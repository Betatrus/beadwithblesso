import { describe, expect, it } from "vitest";
import { parseShippingCsv } from "./shipping-csv";

describe("parseShippingCsv", () => {
  it("maps country names, kg ranges, money values, and optional partner defaults", () => {
    const rows = parseShippingCsv("Destination Country,Weight (kg),Price,Min Days,Max Days\nGhana,1-1.5 kg,GH₵1250,2,4", "DHL");
    expect(rows[0]?.rate).toMatchObject({ carrier: "DHL", destination_country: "GH", max_weight_kg: 1.5, fixed_prices: { GHS: 1250 }, transit_days_min: 2, transit_days_max: 4 });
  });
  it("accepts explicit carriers and separate weight brackets", () => {
    const rows = parseShippingCsv("carrier,country,weight,price,currency\nGUO,GH,0.5kg,120,GHS\nDHL,GH,2-2.5,200,GHS", "GUO");
    expect(rows.map(row => row.rate?.max_weight_kg)).toEqual([0.5, 2.5]);
    expect(rows.map(row => row.rate?.carrier)).toEqual(["GUO", "DHL"]);
  });
  it("flags malformed countries, unsupported currencies, and duplicate brackets", () => {
    const rows = parseShippingCsv("carrier,country,weight,price,currency\nDHL,Narnia,1,20,USD\nDHL,GH,1,20,USD\nDHL,GH,1,20,GHS\nDHL,GH,1kg,22,GHS", "GUO");
    expect(rows[0]?.error).toContain("Unknown destination");
    expect(rows[1]?.error).toContain("must use");
    expect(rows[3]?.error).toContain("Duplicate");
  });
  it("supports quoted commas and BOM exported by spreadsheet apps", () => {
    const rows = parseShippingCsv('\uFEFFcarrier,destination,weight kg,price\r\nGUO,"United States",1 kg,25', "DHL");
    expect(rows[0]?.rate).toMatchObject({ carrier: "GUO", destination_country: "US", max_weight_kg: 1, fixed_prices: { USD: 25 } });
  });
});
