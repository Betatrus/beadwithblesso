export type OrderEmailEvent = "received" | "processing" | "completed";

export type OrderEmailDetails = {
  orderId: string;
  customerName: string | null;
  customerEmail: string | null;
};

const EVENT_COPY: Record<OrderEmailEvent, { subject: string; heading: string; message: string }> = {
  received: {
    subject: "We received your BEADWITHBLESSO order",
    heading: "Your order has been received",
    message: "We have received your order and will keep you updated as it moves through our atelier.",
  },
  processing: {
    subject: "Your BEADWITHBLESSO order is being prepared",
    heading: "Your order is being prepared",
    message: "Our atelier has accepted your order and begun preparing it.",
  },
  completed: {
    subject: "Your BEADWITHBLESSO order is complete",
    heading: "Your order has been fulfilled",
    message: "Your order has been fulfilled and sent to you. Thank you for choosing BEADWITHBLESSO.",
  },
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

/** Sends one transactional order email through Brevo. Call only from server code. */
export async function sendOrderEmail(event: OrderEmailEvent, order: OrderEmailDetails): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) return false;
  if (!order.customerEmail) return false;

  const copy = EVENT_COPY[event];
  const customerName = order.customerName?.trim() || "there";
  const safeName = escapeHtml(customerName);
  const safeOrderId = escapeHtml(order.orderId);
  const textContent = `Hello ${customerName},\n\n${copy.message}\n\nOrder reference: ${order.orderId}\n\nBEADWITHBLESSO`;
  const htmlContent = `<html><body><main><h1>${copy.heading}</h1><p>Hello ${safeName},</p><p>${copy.message}</p><p>Order reference: <strong>${safeOrderId}</strong></p><p>BEADWITHBLESSO</p></main></body></html>`;

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: process.env.BREVO_SENDER_NAME || "BEADWITHBLESSO" },
      to: [{ email: order.customerEmail, name: customerName }],
      subject: copy.subject,
      textContent,
      htmlContent,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`Brevo order email failed (${response.status}): ${body.slice(0, 500)}`);
    return false;
  }
  return true;
}
