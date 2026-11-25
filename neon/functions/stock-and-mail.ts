import { attachDatabasePool } from "@neon/functions";
import { Hono } from "hono";
import { Pool } from "pg";
import { renderOrderMail, type OrderMailEvent, type OrderMailSnapshot } from "../../src/lib/order-email-template";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
attachDatabasePool(pool);

const app = new Hono();
const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const MAX_EMAILS_PER_RUN = 25;

app.post("/", async (context) => {
  const invocationId = context.req.header("x-neon-trigger-invocation-id");
  if (!invocationId) return context.json({ error: "Scheduled invocation required" }, 401);
  const delivery = await context.req.json<{ data?: { scheduled_at?: string } }>().catch(() => ({}));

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
    RETURNING outbox.id, outbox.order_id, outbox.event, outbox.attempts
  `, [MAX_EMAILS_PER_RUN]);

  let sent = 0;
  let failed = 0;
  for (const message of claimed.rows) {
    try {
      const result = await pool.query(`
        SELECT order_number, token, customer_first_name, customer_name, customer_email,
               items, subtotal, shipping, total, currency, carrier, destination_country,
               paid_at, payment_reference
          FROM public.orders WHERE id=$1 LIMIT 1
      `, [message.order_id]);
      const order = result.rows[0] as OrderMailSnapshot & { paid_at: Date | null; payment_reference: string | null } | undefined;
      if (!order || !order.customer_email) throw new Error("The order is missing its customer email details");
      if (message.event === "received" && (!order.paid_at || !order.payment_reference)) throw new Error("Payment has not been confirmed for this order");

      const email = renderOrderMail(message.event as OrderMailEvent, order, process.env.BREVO_LOGO_URL);
      const apiKey = process.env.BREVO_API_KEY;
      const senderEmail = process.env.BREVO_SENDER_EMAIL;
      if (!apiKey || !senderEmail) throw new Error("Brevo is not configured");
      const firstName = order.customer_first_name || order.customer_name?.trim().split(/\s+/)[0] || "Customer";
      const response = await fetch(BREVO_URL, {
        method: "POST",
        headers: { accept: "application/json", "api-key": apiKey, "content-type": "application/json" },
        body: JSON.stringify({
          sender: { email: senderEmail, name: process.env.BREVO_SENDER_NAME || "BEADWITHBLESSO" },
          to: [{ email: order.customer_email, name: firstName }],
          subject: email.subject,
          textContent: email.textContent,
          htmlContent: email.htmlContent,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`Brevo returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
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

export default app;
