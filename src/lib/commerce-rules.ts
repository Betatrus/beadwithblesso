export function toKobo(total: number, rate: number) {
  const amount = Math.round(total * rate * 100);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(amount)) throw new Error("Invalid payment amount");
  return amount;
}
export function verifiedTransaction(tx: { status?: string; reference?: string; amount?: number; currency?: string }, reference: string, amount: number) {
  return tx.status === "success" && tx.reference === reference && tx.amount === amount && tx.currency === "NGN";
}
export function workingDaysSince(start: string, now = new Date()) {
  const date = new Date(start); let days = 0;
  date.setUTCHours(0, 0, 0, 0);
  while (date.getTime() < now.getTime()) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date <= now && date.getUTCDay() !== 0 && date.getUTCDay() !== 6) days++;
  }
  return days;
}
export function orderAlert(order: { status: string; created_at: string; viewed_at?: string | null }, pendingHours = 48, processingDays = 21, now = new Date()) {
  if (order.status === "pending" && now.getTime() - new Date(order.created_at).getTime() > pendingHours * 3600000) return "Pending overdue";
  if (order.status === "processing" && workingDaysSince(order.viewed_at || order.created_at, now) > processingDays) return "Processing overdue";
  return null;
}
export function customerKey(name: string | null, email: string | null) { return `${(name || "").trim().toLowerCase().replace(/\s+/g, " ")}|${(email || "").trim().toLowerCase()}`; }