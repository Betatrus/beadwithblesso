import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import type { Database } from "@/integration-neon/types";
import { neon } from "@/integration-neon/client";
import { currencyForCountry } from "./pricing";

export type Variant = Database["public"]["Tables"]["product_variants"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"] & { variants: Variant[] };
export type Rate = Database["public"]["Tables"]["shipping_rates"]["Row"];

function applyProductDiscount(product: Product): Product {
  if (!product.discount_type || !product.discount_value) return product;
  const prices = { ...((product.fixed_prices || {}) as Record<string, number>) };
  for (const [currency, raw] of Object.entries(prices)) {
    if (typeof raw !== "number" || raw <= 0) continue;
    if (product.discount_type === "percent") prices[currency] = Math.max(0.01, raw * (1 - Number(product.discount_value) / 100));
    else if (currency === product.discount_currency || (product.discount_currency === "USD" && currency === "GLOBAL_USD") || (/^[A-Z]{2}$/.test(currency) && currencyForCountry(currency) === product.discount_currency)) prices[currency] = Math.max(0.01, raw - Number(product.discount_value));
  }
  return { ...product, fixed_prices: prices as Product["fixed_prices"] };
}

export const listProducts = createServerFn({ method: "GET" }).handler(async (): Promise<Product[]> => {
  const { data, error } = await neon.from("products").select("*, variants:product_variants(*)").eq("is_active", true).order("sort");
  if (error) throw new Error(error.message);
  return (data as Product[]).map((product) => applyProductDiscount({ ...product, variants: [...product.variants].sort((a, b) => a.sort - b.sort) }));
});

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => String(slug).slice(0, 200))
  .handler(async ({ data: slug }): Promise<Product | null> => {
    const { data, error } = await neon.from("products").select("*, variants:product_variants(*)").eq("slug", slug).eq("is_active", true).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const product = data as Product;
    return applyProductDiscount({ ...product, variants: [...product.variants].sort((a, b) => a.sort - b.sort) });
  });

export const listRates = createServerFn({ method: "GET" }).handler(async (): Promise<Rate[]> => {
  const { data, error } = await neon.from("shipping_rates").select("*");
  if (error) throw new Error(error.message);
  return data;
});

export const detectCountry = createServerFn({ method: "GET" }).handler(async () => {
  const candidates = [getRequestHeader("x-vercel-ip-country"), getRequestHeader("cf-ipcountry"), getRequestHeader("x-country-code")];
  const country = candidates.find((value) => value && /^[A-Za-z]{2}$/.test(value) && value.toUpperCase() !== "XX");
  return { country: country ? country.toUpperCase() : null };
});
