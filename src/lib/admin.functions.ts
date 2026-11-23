import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integration-supabase/auth-middleware";
import { z } from "zod";
const prices = z.record(z.number().positive().max(1000000000));
const uuid = z.string().uuid();
const text = z.string().trim().min(1).max(200);
const url = z.string().max(2048).refine(v => v.startsWith("/products/") || /^https:\/\//.test(v), "Use an HTTPS image URL");
export const adminOverview = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
 if (!allowed) throw new Error("This account does not have atelier access.");
 const results = await Promise.all([context.supabase.from("products").select("*, product_variants(*)").order("sort"), context.supabase.from("orders").select("*").order("created_at", { ascending: false }), context.supabase.from("leads").select("*").order("created_at", { ascending: false }), context.supabase.from("shipping_rates").select("*").order("max_weight_kg"), context.supabase.from("articles").select("*").order("created_at", { ascending: false }), context.supabase.from("atelier_settings").select("*").eq("id", "atelier").maybeSingle()]);
 for (const r of results) if (r.error) throw new Error("Atelier records could not be loaded.");
 return { products: results[0].data ?? [], orders: results[1].data ?? [], leads: results[2].data ?? [], rates: results[3].data ?? [], articles: results[4].data ?? [], settings: results[5].data };
});
const productSchema = z.object({ id: uuid.optional(), name: text, slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200), description: z.string().max(10000), category: z.enum(["beaded-accessories", "beaded-bags", "beaded-bralet"]), dimensions: z.string().max(300), weight_kg: z.number().positive().max(100), production_days_min: z.number().int().min(1).max(365), production_days_max: z.number().int().min(1).max(365), fixed_prices: prices, is_active: z.boolean(), is_best_seller: z.boolean() }).refine(p => p.production_days_max >= p.production_days_min, "Maximum timeline must follow minimum");
const variantSchema = z.object({ id: uuid.optional(), product_id: uuid, color_name: text, color_hex: z.string().regex(/^#[a-fA-F0-9]{6}$/), images: z.array(url).max(20), fulfillment_model: z.enum(["inventory", "production"]), stock_quantity: z.number().int().min(0).max(100000) }).refine(v => v.fulfillment_model !== "inventory" || v.stock_quantity > 0, "Ready-to-ship variants require positive stock");
const rateSchema = z.object({ id: uuid.optional(), carrier: z.enum(["GUO", "DHL"]), zone: z.enum(["nigeria", "africa", "international"]), destination_country: z.string().regex(/^[A-Z]{2}$/).nullable(), max_weight_kg: z.number().positive().max(1000), fixed_prices: prices, transit_days_min: z.number().int().min(1).max(365), transit_days_max: z.number().int().min(1).max(365) }).refine(r => r.transit_days_max >= r.transit_days_min && (r.carrier === "DHL" ? r.zone === "international" : r.zone !== "international"), "Check carrier, zone and transit days");
const articleSchema = z.object({ id: uuid.optional(), title: text, slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200), excerpt: z.string().max(1000), body: z.string().max(100000), cover_image: url.nullable(), meta_title: z.string().max(200), meta_description: z.string().max(300), published: z.boolean() });
export const saveProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => productSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { data: row, error } = await context.supabase.from("products").upsert((({ id, ...rest }) => ({ ...rest, fulfillment: "ready", ...(id ? { id } : {}) }))(data)).select("id").single(); if (error) throw new Error("Product could not be saved. Check the unique slug."); return row;
});
export const saveVariant = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => variantSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { error } = await context.supabase.from("product_variants").upsert((({ id, ...rest }) => ({ ...rest, ...(id ? { id } : {}) }))(data)); if (error) throw new Error("Colour could not be saved"); return { ok: true };
});
export const saveRate = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => rateSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { error } = await context.supabase.from("shipping_rates").upsert((({ id, ...rest }) => ({ ...rest, ...(id ? { id } : {}) }))(data)); if (error) throw new Error("Shipping could not be saved"); return { ok: true };
});
export const saveArticle = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => articleSchema.parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { error } = await context.supabase.from("articles").upsert((({ id, ...rest }) => ({ ...rest, updated_at: new Date().toISOString(), ...(id ? { id } : {}) }))(data)); if (error) throw new Error("Article could not be saved. Check the unique slug."); return { ok: true };
});
export const manageOrder = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: uuid, action: z.enum(["view", "complete"]) }).parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 if (data.action === "view") { const { error } = await context.supabase.rpc("view_order", { _id: data.id }); if (error) throw new Error("Order could not be opened"); }
 else { const { data: updated, error } = await context.supabase.from("orders").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", data.id).eq("status", "processing").select("id").maybeSingle(); if (error || !updated) throw new Error("Only processing orders can be completed"); }
 return { ok: true };
});
export const saveSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ pending_sla_hours: z.number().int().min(1).max(720), processing_sla_days: z.number().int().min(14).max(21), review_url: z.string().url().startsWith("https://").max(2048).or(z.literal("")) }).parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { error } = await context.supabase.from("atelier_settings").upsert({ id: "atelier", ...data }); if (error) throw new Error("Settings could not be saved"); return { ok: true };
});
export const assignStaff = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ user_id: uuid, grant: z.boolean() }).parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed || data.user_id === context.userId) throw new Error("Cannot change your own access");
 const { supabaseAdmin } = await import("@/integration-supabase/client.server");
 const { error } = data.grant ? await supabaseAdmin.from("user_roles").upsert({ user_id: data.user_id, role: "admin" }, { onConflict: "user_id,role" }) : await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id).eq("role", "admin"); if (error) throw new Error("Staff access could not be changed. Use an existing account ID."); return { ok: true };
});
export const createInvoice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ design: z.string().trim().min(1).max(2000), currency: z.enum(["NGN","GHS","KES","ZAR","GBP","EUR","CAD","AUD","NZD","MXN","PHP","USD"]), country: z.string().regex(/^[A-Z]{2}$/), weight_kg: z.number().positive().max(100), price: z.number().positive().max(1000000000), days: z.number().int().min(1).max(30) }).parse(d)).handler(async ({ data, context }) => {
 const { data: allowed } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }); if (!allowed) throw new Error("Forbidden");
 const { days, ...invoice } = data; const { data: row, error } = await context.supabase.from("custom_invoices").insert({ ...invoice, expires_at: new Date(Date.now() + days * 86400000).toISOString() }).select("token").single(); if (error) throw new Error("Invoice could not be created"); return row;
});
