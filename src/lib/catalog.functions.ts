import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type Variant = Database["public"]["Tables"]["product_variants"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"] & { variants: Variant[] };
export type Rate = Database["public"]["Tables"]["shipping_rates"]["Row"];

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const listProducts = createServerFn({ method: "GET" }).handler(async (): Promise<Product[]> => {
  const { data, error } = await publicClient()
    .from("products")
    .select("*, variants:product_variants(*)")
    .eq("is_active", true)
    .order("sort");
  if (error) throw new Error(error.message);
  return (data as Product[]).map((p) => ({ ...p, variants: [...p.variants].sort((a, b) => a.sort - b.sort) }));
});

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => String(slug).slice(0, 200))
  .handler(async ({ data: slug }): Promise<Product | null> => {
    const { data, error } = await publicClient()
      .from("products")
      .select("*, variants:product_variants(*)")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const p = data as Product;
    return { ...p, variants: [...p.variants].sort((a, b) => a.sort - b.sort) };
  });

export const listRates = createServerFn({ method: "GET" }).handler(async (): Promise<Rate[]> => {
  const { data, error } = await publicClient().from("shipping_rates").select("*");
  if (error) throw new Error(error.message);
  return data;
});

export const detectCountry = createServerFn({ method: "GET" }).handler(async () => {
  const c = getRequestHeader("x-vercel-ip-country") || getRequestHeader("cf-ipcountry") || null;
  return { country: c && c !== "XX" ? c.toUpperCase() : null };
});
