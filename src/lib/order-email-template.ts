export type OrderMailEvent = "received" | "processing" | "completed";
export type OrderMailItem = {
  name?: string | null;
  color?: string | null;
  variant_name?: string | null;
  quantity?: number | string | null;
  qty?: number | string | null;
  unit_price?: number | string | null;
  fulfillment?: string | null;
  fulfillment_model?: string | null;
  timeline?: string | null;
  description?: string | null;
};
export type OrderMailSnapshot = {
  order_number?: number | string | null;
  token?: string | null;
  customer_first_name?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  items?: OrderMailItem[] | string | null;
  subtotal?: number | string | null;
  shipping?: number | string | null;
  total?: number | string | null;
  currency?: string | null;
  carrier?: string | null;
  destination_country?: string | null;
};
export type RenderedOrderMail = { subject: string; textContent: string; htmlContent: string };

const BRAND = "BEADWITHBLESSO";
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}
function itemsOf(value: OrderMailSnapshot["items"]): OrderMailItem[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try { const parsed: unknown = JSON.parse(value); return Array.isArray(parsed) ? parsed as OrderMailItem[] : []; } catch { return []; }
  }
  return [];
}
function amount(value: unknown, currency: string): string {
  const numeric = Number(value || 0);
  try { return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(numeric); }
  catch { return `${currency} ${numeric.toFixed(2)}`; }
}
function isMadeToOrder(item: OrderMailItem): boolean {
  const kind = `${item.fulfillment || ""} ${item.fulfillment_model || ""} ${item.timeline || ""}`.toLowerCase();
  return /made.?to.?order|production|hand.?crafted on order/.test(kind);
}
function orderNumber(order: OrderMailSnapshot): string {
  if (order.order_number != null) return `BWB-${String(order.order_number).padStart(6, "0")}`;
  return `BWB-${(order.token || "order").slice(0, 8).toUpperCase()}`;
}

export function renderOrderMail(event: OrderMailEvent, order: OrderMailSnapshot, logoUrl?: string): RenderedOrderMail {
  const firstName = (order.customer_first_name || order.customer_name?.trim().split(/\s+/)[0] || "there").trim();
  const safeFirstName = escapeHtml(firstName);
  const number = orderNumber(order);
  const safeNumber = escapeHtml(number);
  const currency = order.currency || "USD";
  const items = itemsOf(order.items);
  const itemRows = items.map((item) => {
    const title = item.name || "BEADWITHBLESSO piece";
    const variant = item.color || item.variant_name;
    const qty = Number(item.qty ?? item.quantity ?? 1);
    const unit = Number(item.unit_price || 0);
    return { title, variant, qty, lineTotal: unit * qty, madeToOrder: isMadeToOrder(item) };
  });
  const hasProduction = itemRows.some((item) => item.madeToOrder);
  const hasReadyStock = itemRows.some((item) => !item.madeToOrder);
  const copy = event === "received"
    ? { subject: `Payment received · ${number}`, heading: "We’ve received your payment", message: `Thank you, ${firstName}. Your payment has been received, and our team will be working on your order shortly.` }
    : event === "processing"
      ? { subject: `Our atelier has started your order · ${number}`, heading: "Your order is being processed", message: `Hello ${firstName}, our team has accepted your order and started working on it.` }
      : { subject: `Your order is ready for dispatch · ${number}`, heading: "Your order is ready for dispatch", message: `Hello ${firstName}, our team has marked your order completed, and it is now ready for dispatch.` };
  const statusNote = event === "processing"
    ? hasProduction && hasReadyStock
      ? "Some pieces are made to order and take approximately 15 days to complete. In stock items are being prepared for dispatch. We’ll let you know as soon as the production pieces are ready."
      : hasProduction
        ? "Your made-to-order piece takes approximately 15 days to complete. We’ll let you know as soon as it is ready for dispatch."
        : "Your item is in stock, and our team will prepare it for dispatch shortly."
    : event === "completed"
      ? "We’ll share any further dispatch updates with you as they become available."
      : "We’ll send you another update when our team accepts your order for processing.";
  const safeMessage = escapeHtml(copy.message);
  const safeStatusNote = escapeHtml(statusNote);
  const safeLogoUrl = logoUrl && /^https:\/\//i.test(logoUrl) ? escapeHtml(logoUrl) : "";
  const itemText = itemRows.length
    ? itemRows.map((item) => `• ${item.title}${item.variant ? ` · ${item.variant}` : ""} × ${item.qty} — ${amount(item.lineTotal, currency)}`).join("\n")
    : "Order items are being prepared.";
  const lines = [
    `Hello ${firstName},`, "", copy.message, statusNote, "", `Order number: ${number}`, "Order details:", itemText,
    `Subtotal: ${amount(order.subtotal, currency)}`,
    `Shipping${order.carrier ? ` (${order.carrier})` : ""}: ${amount(order.shipping, currency)}`,
    `Total: ${amount(order.total, currency)}`,
    order.destination_country ? `Delivering to: ${order.destination_country}` : "",
    "", `With care,\n${BRAND}`,
  ].filter(Boolean);
  const rowsHtml = itemRows.map((item) => `<tr><td style="padding:12px 8px;border-bottom:1px solid #eee;color:#29251f">${escapeHtml(item.title)}${item.variant ? `<br><span style="font-size:12px;color:#736b60">${escapeHtml(item.variant)}</span>` : ""}</td><td style="padding:12px 8px;border-bottom:1px solid #eee;text-align:center">${item.qty}</td><td style="padding:12px 8px;border-bottom:1px solid #eee;text-align:right">${escapeHtml(amount(item.lineTotal, currency))}</td></tr>`).join("");
  const logo = safeLogoUrl
    ? `<img src="${safeLogoUrl}" alt="${BRAND}" width="160" style="display:block;max-width:160px;max-height:72px;margin:0 auto 10px;object-fit:contain">`
    : "";
  const htmlContent = `<!doctype html><html><body style="margin:0;background:#f7f5f1;font-family:Arial,sans-serif;color:#29251f"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f5f1;padding:32px 12px"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;border:1px solid #e8e1d5"><tr><td style="padding:30px 28px 12px;text-align:center">${logo}<div style="font-family:Georgia,serif;font-size:21px;letter-spacing:3px;color:#634b2b">${BRAND}</div><div style="height:2px;width:56px;background:#b99a62;margin:18px auto"></div></td></tr><tr><td style="padding:4px 32px 30px"><p style="font-size:12px;letter-spacing:1.5px;color:#8a7756;text-transform:uppercase">ORDER ${safeNumber}</p><h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;color:#634b2b;margin:12px 0">${escapeHtml(copy.heading)}</h1><p style="font-size:15px;line-height:1.7">${safeMessage}</p><p style="font-size:14px;line-height:1.7;color:#625b51">${safeStatusNote}</p><h2 style="font-family:Georgia,serif;font-size:20px;font-weight:400;margin:28px 0 8px">Your order</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px"><thead><tr><th align="left" style="padding:8px">Item</th><th align="center" style="padding:8px">Qty</th><th align="right" style="padding:8px">Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;margin-top:12px"><tr><td style="padding:5px 8px">Subtotal</td><td align="right" style="padding:5px 8px">${escapeHtml(amount(order.subtotal, currency))}</td></tr><tr><td style="padding:5px 8px">Shipping${order.carrier ? ` · ${escapeHtml(order.carrier)}` : ""}</td><td align="right" style="padding:5px 8px">${escapeHtml(amount(order.shipping, currency))}</td></tr><tr><td style="padding:12px 8px;border-top:1px solid #ddd;font-weight:bold">Total</td><td align="right" style="padding:12px 8px;border-top:1px solid #ddd;font-weight:bold">${escapeHtml(amount(order.total, currency))}</td></tr></table>${order.destination_country ? `<p style="font-size:13px;color:#625b51">Destination: ${escapeHtml(order.destination_country)}</p>` : ""}<p style="margin-top:28px;font-size:14px;line-height:1.7">With care,<br><strong>${BRAND}</strong></p></td></tr><tr><td style="padding:18px 28px;background:#f7f5f1;text-align:center;color:#776f63;font-size:11px;line-height:1.6">A thoughtful piece, made with care.<br>${BRAND}</td></tr></table></td></tr></table></body></html>`;
  return { subject: copy.subject, textContent: lines.join("\n"), htmlContent };
}
