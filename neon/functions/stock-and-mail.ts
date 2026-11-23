import { attachDatabasePool } from "@neon/functions";
import { Hono } from "hono";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
attachDatabasePool(pool);

const app = new Hono();
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const MAX_EMAILS_PER_RUN = 25;

app.post("/", async (context) => {
  const invocationId = context.req.header("x-neon-trigger-invocation-id");
  if (!invocationId) return context.json({ error: "Scheduled invocation required" }, 401);
  const delivery = await context.req.json<{ data?: { scheduled_at?: string }; invocation_id?: string }>().catch(() => ({}));

  const switched = await pool.query(`
    UPDATE public.product_variants
       SET fulfillment_model = 'production'
       WHERE stock_quantity - reserved_quantity <= 0 AND fulfillment_model = 'inventory'
  `);

  await pool.query(`UPDATE public.order_email_outbox SET status='pending', locked_at=NULL WHERE status='sending' AND locked_at < now() - interval '10 minutes'`);

  const claimed = await pool.query(`
    WITH due AS (
      SELECT id FROM public.order_email_outbox
       WHERE status = 'pending' AND available_at <= now()
       ORDER BY created_at
       FOR UPDATE SKIP LOCKED
       LIMIT $1
    )
    UPDATE public.order_email_outbox AS outbox
       SET status = 'sending', attempts = attempts + 1, locked_at = now()
      FROM due
     WHERE outbox.id = due.id
    RETURNING outbox.id, outbox.event, outbox.recipient_email, outbox.customer_name,
              outbox.order_token, outbox.attempts
  `, [MAX_EMAILS_PER_RUN]);

  let sent = 0;
  let failed = 0;
  for (const message of claimed.rows) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;
    if (!apiKey || !senderEmail) {
      await pool.query(`UPDATE public.order_email_outbox SET status='pending', available_at=now()+interval '15 minutes', locked_at=NULL, last_error='Brevo is not configured' WHERE id=$1`, [message.id]);
      failed += 1;
      continue;
    }

    const copy = emailCopy(message.event);
    try {
      const response = await fetch(BREVO_URL, {
        method: "POST",
        headers: { accept: "application/json", "api-key": apiKey, "content-type": "application/json" },
        body: JSON.stringify({
          sender: { email: senderEmail, name: process.env.BREVO_SENDER_NAME || "BEADWITHBLESSO" },
          to: [{ email: message.recipient_email, name: message.customer_name || "Customer" }],
          subject: copy.subject,
          textContent: `${copy.heading}\n\n${copy.message}\n\nOrder reference: ${message.order_token.slice(0, 8).toUpperCase()}\n\nBEADWITHBLESSO`,
          htmlContent: `<html><body><h1>${copy.heading}</h1><p>${copy.message}</p><p>Order reference: <strong>${message.order_token.slice(0, 8).toUpperCase()}</strong></p><p>BEADWITHBLESSO</p></body></html>`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Brevo returned HTTP ${response.status}`);
      await pool.query(`UPDATE public.order_email_outbox SET status='sent', sent_at=now(), locked_at=NULL, last_error=NULL WHERE id=$1`, [message.id]);
      sent += 1;
    } catch (error) {
      const retryDelayMinutes = Math.min(60, 2 ** Math.min(Number(message.attempts), 6));
      const exhausted = Number(message.attempts) >= 8;
      await pool.query(
        `UPDATE public.order_email_outbox SET status=$2, available_at=now()+($3::text || ' minutes')::interval, locked_at=NULL, last_error=$4 WHERE id=$1`,
        [message.id, exhausted ? "failed" : "pending", retryDelayMinutes, error instanceof Error ? error.message.slice(0, 500) : "Email request failed"],
      );
      failed += 1;
    }
  }

  return context.json({ ok: true, scheduled_at: delivery.data?.scheduled_at ?? null, switched_to_production: switched.rowCount ?? 0, emails_sent: sent, emails_failed: failed });
});

function emailCopy(event: string): { subject: string; heading: string; message: string } {
  if (event === "processing") return { subject: "Your BEADWITHBLESSO order is being prepared", heading: "Your order is being prepared", message: "Our atelier has accepted your order and begun preparing it." };
  if (event === "completed") return { subject: "Your BEADWITHBLESSO order is complete", heading: "Your order has been fulfilled", message: "Your order has been fulfilled and sent to you. Thank you for choosing BEADWITHBLESSO." };
  return { subject: "We received your BEADWITHBLESSO order", heading: "Your order has been received", message: "We have received your order and will keep you updated as it moves through our atelier." };
}

export default app;
