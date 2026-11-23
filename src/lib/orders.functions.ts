import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CURRENCIES, priceIn, shippingCost, type Currency } from "./pricing";

const createSchema = z.object({
  currency: z.enum(CURRENCIES as [Currency, ...Currency[]]),
  country: z.string().length(2),
  items: z.array(z.object({ variant_id: z.string().uuid(), qty: z.number().int().min(1).max(20) })).min(1).max(30),
  customer_name: z.string().trim().min(1).max(200),
  customer_email: z.string().trim().email().max(255),
  customer_phone: z.string().trim().min(5).max(40),
  address: z.string().trim().min(5).max(1000),
  notes: z.string().max(2000).optional(),
});

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data }) => {
    throw new Error("Online payments are not configured. Your bag remains saved.");
    return { token: "" };
  });

export const getOrder = createServerFn({ method: "GET" })
  .inputValidator((t: string) => z.string().regex(/^[a-f0-9]{20,64}$/).parse(t))
  .handler(async ({ data: token }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("orders")
      .select("token, source, status, currency, items, subtotal, shipping, total, carrier, destination_country, weight_kg, customer_name, customer_email, customer_phone, address, notes, attribution, created_at")
      .eq("token", token)
      .maybeSingle();
    const { data: settings } = await supabaseAdmin.from("atelier_settings").select("review_url").eq("id", "atelier").maybeSingle();
    return data ? { ...data, review_url: settings?.review_url || null } : null;
  });

const confirmSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{20,64}$/),
  customer_name: z.string().trim().min(1).max(200).optional(),
  customer_email: z.string().trim().email().max(255).optional(),
  customer_phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(1000).optional(),
});

/** Customer reports payment complete; admin verifies the transfer and moves the order on. */
export const confirmPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => confirmSchema.parse(d))
  .handler(async ({ data }) => {
    throw new Error("Payment must be verified by the payment provider.");
  });

export const submitAttribution = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ token: z.string().regex(/^[a-f0-9]{20,64}$/), attribution: z.string().trim().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("orders").update({ attribution: data.attribution }).eq("token", data.token).is("attribution", null).in("status", ["pending", "processing", "completed"]).select("token");
    if (error || !rows?.length) throw new Error("Your answer could not be saved. Please try again.");
    return { ok: true };
  });
