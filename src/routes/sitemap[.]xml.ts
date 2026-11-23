import { createFileRoute } from '@tanstack/react-router';
import { getRouterInstance } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sitemapStaticPaths, sitemapXML, sitemapPathForLocation, isSitemapRouteIncluded, paginatedRows, type SitemapEntry } from '@/lib/sitemap';
export const Route = createFileRoute('/sitemap.xml')({ staticData: { sitemap: false }, server: { handlers: { GET: async () => {
 try {
 const router = await getRouterInstance(); const entries: SitemapEntry[] = sitemapStaticPaths(router).map(path => ({ path }));
 const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
 const client = createClient<Database>(process.env['SUPABASE_URL']!, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h }); } } });
 const productId = '/product/$slug'; if (isSitemapRouteIncluded(router.routesById[productId])) { const rows = await paginatedRows(async (start, end) => await client.from('products').select('slug').eq('is_active', true).order('id').range(start,end)); for (const row of rows) { const location = router.buildLocation({ to: '/product/$slug', params: { slug: row.slug }, search: () => ({}), hash: '' }); const path = sitemapPathForLocation(router, location, productId); if (path) entries.push({ path }); } }
 const blogId = '/blog/$slug'; if (isSitemapRouteIncluded(router.routesById[blogId])) { const rows = await paginatedRows(async (start, end) => await client.from('articles').select('slug,updated_at').eq('published', true).order('id').range(start,end)); for (const row of rows) { const location = router.buildLocation({ to: '/blog/$slug', params: { slug: row.slug }, search: () => ({}), hash: '' }); const path = sitemapPathForLocation(router, location, blogId); if (path) entries.push({ path, lastmod: row.updated_at }); } }
 return new Response(sitemapXML('https://bead-and-blush-boutique.lovable.app', entries), { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } });
 } catch { return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
} } } });