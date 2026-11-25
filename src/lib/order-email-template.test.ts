import { describe, expect, it } from "vitest";
import { renderOrderMail } from "./order-email-template";

const order = {
  order_number: 47,
  token: "abcdef1234567890",
  customer_first_name: "Ama",
  customer_name: "Ama Mensah",
  customer_email: "ama@example.com",
  currency: "GHS",
  items: [
    { name: "African Band Bead", color: "Blue", qty: 2, unit_price: 450, fulfillment: "made_to_order", timeline: "10–15 days" },
    { name: "Beaded Clutch", color: "Gold", qty: 1, unit_price: 900, fulfillment_model: "inventory" },
  ],
  subtotal: 1800,
  shipping: 120,
  total: 1920,
  carrier: "GUO",
  destination_country: "GH",
};

describe("transactional order email templates", () => {
  it("personalizes the payment confirmation and includes the order breakdown", () => {
    const mail = renderOrderMail("received", { ...order, items: order.items.slice(0, 1) });
    expect(mail.subject).toContain("BWB-000047");
    expect(mail.textContent).toContain("Hello Ama");
    expect(mail.textContent).toContain("payment has been received");
    expect(mail.textContent).toContain("African Band Bead · Blue × 2");
    expect(mail.textContent.replaceAll("\u00a0", " ")).toContain("Shipping (GUO): GHS 120.00");
    expect(mail.htmlContent).toContain("BEADWITHBLESSO");
  });

  it("explains the production timeline and the dispatch update", () => {
    const mail = renderOrderMail("processing", { ...order, items: order.items.slice(0, 1) });
    expect(mail.textContent).toContain("approximately 15 days to complete");
    expect(mail.textContent).toContain("ready for dispatch");
    expect(mail.htmlContent).toContain("Your order is being processed");
  });

  it("tells customers stocked items are being prepared for dispatch", () => {
    const mail = renderOrderMail("processing", { ...order, items: order.items.slice(1) });
    expect(mail.textContent).toContain("in stock");
    expect(mail.textContent).toContain("prepare it for dispatch shortly");
  });

  it("says completed orders are ready for dispatch, without claiming they were sent", () => {
    const mail = renderOrderMail("completed", order);
    expect(mail.subject).toContain("ready for dispatch");
    expect(mail.textContent).toContain("marked your order completed");
    expect(mail.textContent).toContain("ready for dispatch");
    expect(mail.textContent).not.toContain("sent to you");
  });

  it("escapes customer and product text in HTML", () => {
    const mail = renderOrderMail("received", { ...order, customer_first_name: "<Ama>", items: [{ name: "<Bracelet>", qty: 1, unit_price: 5 }] }, "https://cdn.example.com/brand.png");
    expect(mail.htmlContent).toContain("&lt;Ama&gt;");
    expect(mail.htmlContent).toContain("&lt;Bracelet&gt;");
    expect(mail.htmlContent).toContain("https://cdn.example.com/brand.png");
    expect(mail.htmlContent).not.toContain("<Ama>");
  });
});
