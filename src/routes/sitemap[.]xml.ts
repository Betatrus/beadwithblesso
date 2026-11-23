import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { getDatabase } from "@/integration-neon/db.server";
import { sitemapStaticPaths,sitemapXML,sitemapPathForLocation,isSitemapRouteIncluded,type SitemapEntry } from "@/lib/sitemap";
export const Route=createFileRoute("/sitemap.xml")({staticData:{sitemap:false},server:{handlers:{GET:async({request})=>{
 try {
  const router=await getRouterInstance();const entries:SitemapEntry[]=sitemapStaticPaths(router).map(path=>({path}));const sql=getDatabase();
  const productId="/product/$slug";if(isSitemapRouteIncluded(router.routesById[productId])){const products=await sql`SELECT slug FROM public.products WHERE is_active=true ORDER BY id`;for(const row of products){const location=router.buildLocation({to:"/product/$slug",params:{slug:row.slug},search:()=>({}),hash:""});const path=sitemapPathForLocation(router,location,productId);if(path)entries.push({path});}}
  const blogId="/blog/$slug";if(isSitemapRouteIncluded(router.routesById[blogId])){const articles=await sql`SELECT slug,updated_at FROM public.articles WHERE published=true ORDER BY id`;for(const row of articles){const location=router.buildLocation({to:"/blog/$slug",params:{slug:row.slug},search:()=>({}),hash:""});const path=sitemapPathForLocation(router,location,blogId);if(path)entries.push({path,lastmod:row.updated_at});}}
  const siteOrigin=process.env.PUBLIC_SITE_URL||new URL(request.url).origin;
  return new Response(sitemapXML(siteOrigin,entries),{headers:{"Content-Type":"application/xml","Cache-Control":"public, max-age=3600"}});
 }catch{return new Response("Sitemap temporarily unavailable",{status:503,headers:{"Cache-Control":"no-store"}});}
}}}});
