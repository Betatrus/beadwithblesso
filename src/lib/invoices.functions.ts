import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
export const getInvoice = createServerFn({ method: 'GET' }).inputValidator((d: string) => z.string().regex(/^[a-f0-9]{48}$/).parse(d)).handler(async ({ data: token }) => {
 const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
 const { data, error } = await supabaseAdmin.from('custom_invoices').select('token,design,currency,country,weight_kg,price,expires_at').eq('token', token).gt('expires_at', new Date().toISOString()).maybeSingle(); if (error) throw new Error('Invoice unavailable'); return data;
});