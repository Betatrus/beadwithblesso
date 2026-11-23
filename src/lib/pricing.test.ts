import { describe, expect, it } from "vitest";
import { currencyForCountry, fixedPrice, madeToOrder, shippingCost, shippingZone, type ShippingRate } from "./pricing";

const r = (carrier: string, zone: string, max: number, ngn: number, usd: number): ShippingRate => ({
  carrier, zone, max_weight_kg: max, price_ngn: ngn, price_gbp: 0, price_eur: 0, price_usd: usd,
});

describe("fixed market rules", () => {
  it.each([["GH", "GHS"], ["KE", "KES"], ["ZA", "ZAR"], ["CA", "CAD"], ["AU", "AUD"], ["NZ", "NZD"], ["MX", "MXN"], ["PH", "PHP"]])("maps %s to %s", (country, currency) => expect(currencyForCountry(country)).toBe(currency));
  it("keeps US dollars separate from global dollars", () => {
    const p = { price_ngn: 0, price_gbp: 0, price_eur: 0, price_usd: 80, fixed_prices: { GLOBAL_USD: 90 } };
    expect(fixedPrice(p, "USD", "US")).toBe(80);
    expect(fixedPrice(p, "USD", "JP")).toBe(90);
    expect(fixedPrice(p, "PHP", "PH")).toBeNull();
  });
  it("offers made-to-order when inventory reaches zero", () => {
    expect(madeToOrder({ fulfillment: "ready" }, { fulfillment_model: "inventory", stock_quantity: 0 })).toBe(true);
    expect(madeToOrder({ fulfillment: "ready" }, { fulfillment_model: "inventory", stock_quantity: 1 })).toBe(false);
  });
});
const rates = [r("GUO", "nigeria", 1, 5000, 5), r("GUO", "nigeria", 3, 8500, 8), r("DHL", "international", 1, 65000, 45)];

describe("currency by country", () => {
  it("Nigeria uses naira", () => expect(currencyForCountry("NG")).toBe("NGN"));
  it("UK uses pounds", () => expect(currencyForCountry("GB")).toBe("GBP"));
  it("Europe uses euros", () => expect(currencyForCountry("FR")).toBe("EUR"));
  it("Americas, Asia and others use dollars", () => {
    expect(currencyForCountry("US")).toBe("USD");
    expect(currencyForCountry("JP")).toBe("USD");
    expect(currencyForCountry(null)).toBe("USD");
  });
});

describe("shipping carrier", () => {
  it("GUO inside Nigeria and Africa", () => {
    expect(shippingZone("NG").carrier).toBe("GUO");
    expect(shippingZone("KE")).toEqual({ zone: "africa", carrier: "GUO" });
  });
  it("DHL outside Africa", () => expect(shippingZone("GB").carrier).toBe("DHL"));
  it("uses the smallest weight bracket that fits", () => {
    expect(shippingCost(rates, "NG", 1.5, "NGN")).toEqual({ carrier: "GUO", amount: 8500, transit_days_min: null, transit_days_max: null });
    expect(shippingCost(rates, "US", 0.5, "USD")).toEqual({ carrier: "DHL", amount: 45, transit_days_min: null, transit_days_max: null });
  });
});
