import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
function publicClient() {
 const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
 return createClient<Database>(process.env['SUPABASE_URL']!, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h }); } } });
}
export const listArticles = createServerFn({ method: 'GET' }).handler(async () => {
 const { data, error } = await publicClient().from('articles').select('id,title,slug,excerpt,cover_image').eq('published', true).order('created_at', { ascending: false }); if (error) throw new Error('Journal unavailable'); return data;
});
export const getArticle = createServerFn({ method: 'GET' }).inputValidator((d: string) => z.string().regex(/^[a-z0-9-]+$/).max(200).parse(d)).handler(async ({ data }) => {
 const { data: row, error } = await publicClient().from('articles').select('title,slug,body,cover_image,excerpt,meta_title,meta_description').eq('published', true).eq('slug', data).maybeSingle(); if (error) throw new Error('Article unavailable'); return row;
});