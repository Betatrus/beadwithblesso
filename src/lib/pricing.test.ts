import { describe, expect, it } from "vitest";
import { currencyForCountry, fixedPrice, madeToOrder, shippingCost, shippingOptions, shippingZone, type ShippingRate } from "./pricing";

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
    const countryPrices = { price_ngn: 0, price_gbp: 0, price_eur: 0, price_usd: 80, fixed_prices: { US: 125, CA: 140, AU: 160 } };
    expect(fixedPrice(countryPrices, "USD", "US")).toBe(125);
    expect(fixedPrice(countryPrices, "CAD", "CA")).toBe(140);
    expect(fixedPrice(countryPrices, "AUD", "AU")).toBe(160);
    expect(fixedPrice(countryPrices, "USD", "AU")).toBeNull();
  });
  it("offers made-to-order when inventory reaches zero", () => {
    expect(madeToOrder({ fulfillment: "ready" }, { fulfillment_model: "inventory", stock_quantity: 0 })).toBe(true);
    expect(madeToOrder({ fulfillment: "ready" }, { fulfillment_model: "inventory", stock_quantity: 1 })).toBe(false);
  });
});
const rates = [{ ...r("GUO", "nigeria", 1, 5000, 5), destination_country: "NG" }, { ...r("GUO", "nigeria", 3, 8500, 8), destination_country: "NG" }, { ...r("DHL", "international", 1, 65000, 45), destination_country: "US" }];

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
  it("classifies destination regions without assuming a shipping partner", () => {
    expect(shippingZone("NG")).toEqual({ zone: "nigeria" });
    expect(shippingZone("KE")).toEqual({ zone: "africa" });
    expect(shippingZone("GB")).toEqual({ zone: "international" });
  });
  it("uses the selected partner and smallest matching country weight bracket", () => {
    expect(shippingCost(rates, "NG", 1.5, "NGN")).toEqual({ carrier: "GUO", amount: 8500, transit_days_min: null, transit_days_max: null });
    expect(shippingCost(rates, "US", 0.5, "USD")).toEqual({ carrier: "DHL", amount: 45, transit_days_min: null, transit_days_max: null });
  });
  it("lists both partners with the lowest country and weight quote first", () => {
    const ghana = [
      { ...r("GUO", "africa", 0.5, 0, 0), destination_country: "GH", fixed_prices: { GHS: 80 }, transit_days_min: 4, transit_days_max: 6 },
      { ...r("GUO", "africa", 1.5, 0, 0), destination_country: "GH", fixed_prices: { GHS: 120 }, transit_days_min: 4, transit_days_max: 6 },
      { ...r("DHL", "africa", 0.5, 0, 0), destination_country: "GH", fixed_prices: { GHS: 150 }, transit_days_min: 2, transit_days_max: 3 },
      { ...r("DHL", "africa", 1.5, 0, 0), destination_country: "GH", fixed_prices: { GHS: 240 }, transit_days_min: 2, transit_days_max: 3 },
    ];
    const options = shippingOptions(ghana, "GH", 1, "GHS");
    expect(options.map(({ carrier, amount }) => [carrier, amount])).toEqual([["GUO", 120], ["DHL", 240]]);
    expect(options[0]?.transit_days_max).toBe(6);
    expect(options[1]?.transit_days_max).toBe(3);
  });  it("honors the configured partner for each country instead of assuming a regional carrier", () => {
    const ghanaRate = { ...r("DHL", "africa", 2, 0, 0), destination_country: "GH", fixed_prices: { GHS: 1200 } };
    expect(shippingCost([ghanaRate], "GH", 1, "GHS")).toEqual({ carrier: "DHL", amount: 1200, transit_days_min: null, transit_days_max: null });
    expect(shippingCost([], "GH", 1, "GHS")).toBeNull();
    expect(shippingCost([{ ...r("DHL", "international", 1, 0, 45), destination_country: "US" }], "US", 1.5, "USD")).toBeNull();
  });
});
