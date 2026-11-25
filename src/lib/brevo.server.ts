import { renderOrderMail, type OrderMailEvent, type OrderMailSnapshot } from "./order-email-template";

export type OrderEmailEvent = OrderMailEvent;
export type OrderEmailDetails = OrderMailSnapshot & { paid_at?: Date | string | null; payment_reference?: string | null };

/** Direct server-side sender for transactional order mail. Status automation is queued by Neon. */
export async function sendOrderEmail(event: OrderEmailEvent, order: OrderEmailDetails): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail || !order.customer_email) return false;
  if (event === "received" && (!order.paid_at || !order.payment_reference)) return false;

  const email = renderOrderMail(event, order, process.env.BREVO_LOGO_URL);
  const firstName = order.customer_first_name || order.customer_name?.trim().split(/\s+/)[0] || "Customer";
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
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
  if (!response.ok) {
    console.error(`Brevo order email failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
    return false;
  }
  return true;
}
