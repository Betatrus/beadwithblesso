import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDatabase } from "@/integration-neon/db.server";
import { CURRENCIES, type Currency } from "./pricing";

const createSchema = z.object({ currency: z.enum(CURRENCIES as [Currency, ...Currency[]]), country: z.string().length(2), carrier: z.enum(["GUO","DHL"]).optional(), items: z.array(z.object({ variant_id: z.string().uuid(), qty: z.number().int().min(1).max(20) })).min(1).max(30), customer_name: z.string().trim().min(1).max(200), customer_email: z.string().trim().email().max(255), customer_phone: z.string().trim().min(5).max(40), address: z.string().trim().min(5).max(1000), notes: z.string().max(2000).optional() });

// Orders are created only after the payment provider confirms a successful charge.
export const createOrder = createServerFn({ method: "POST" }).inputValidator((d: unknown) => createSchema.parse(d)).handler(async () => { throw new Error("Secure online payment is not configured yet. Your bag remains saved."); });

export const getOrder = createServerFn({ method: "GET" }).inputValidator((t: string) => z.string().regex(/^[a-f0-9]{20,64}$/).parse(t)).handler(async ({ data: token }) => {
  const sql=getDatabase();
  const rows=await sql`SELECT token,source,status,currency,items,subtotal,shipping,total,carrier,destination_country,weight_kg,customer_first_name,customer_last_name,customer_name,customer_email,customer_phone,address,notes,attribution,created_at FROM public.orders WHERE token=${token} LIMIT 1`;
  if(!rows.length) return null;
  const settings=await sql`SELECT review_url FROM public.atelier_settings WHERE id='atelier' LIMIT 1`;
  return {...rows[0],review_url:settings[0]?.review_url??null};
});

export const confirmPayment=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token:z.string().regex(/^[a-f0-9]{20,64}$/)}).parse(d)).handler(async()=>{throw new Error("Payment is confirmed only by the verified Paystack webhook.");});

export const submitAttribution=createServerFn({method:"POST"}).inputValidator((d:unknown)=>z.object({token:z.string().regex(/^[a-f0-9]{20,64}$/),attribution:z.string().trim().min(1).max(200)}).parse(d)).handler(async({data})=>{
 const sql=getDatabase(); const rows=await sql`UPDATE public.orders SET attribution=${data.attribution} WHERE token=${data.token} AND attribution IS NULL AND status IN ('pending','processing','completed') RETURNING token`;
 if(!rows.length) throw new Error("Your answer could not be saved. Please try again."); return {ok:true};
});
