import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDatabase } from "@/integration-neon/db.server";
export const getInvoice=createServerFn({method:"GET"}).inputValidator((value:string)=>z.string().regex(/^[a-f0-9]{48}$/).parse(value)).handler(async({data:token})=>{const sql=getDatabase();const rows=await sql`SELECT token,design,currency,country,weight_kg,price,expires_at FROM public.custom_invoices WHERE token=${token} AND expires_at>now() LIMIT 1`;return rows[0]??null;});
