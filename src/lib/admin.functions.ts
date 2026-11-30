import { createServerFn } from "@tanstack/react-start";
import { requireNeonAuth } from "@/integration-neon/auth-middleware";
import { getDatabase } from "@/integration-neon/db.server";
import { z } from "zod";
import { randomBytes, randomUUID } from "node:crypto";

const prices = z.record(z.number().positive().max(1_000_000_000));
const uuid = z.string().uuid();
const text = z.string().trim().min(1).max(200);
const imageUrl = z.string().max(2048).refine((value) => value.startsWith("/products/") || /^https:\/\//.test(value), "Use an HTTPS image URL");
type StaffRole = "super_admin" | "support_staff" | "technical_officer";

async function rolesFor(userId: string): Promise<StaffRole[]> {
  const sql = getDatabase();
  const rows = await sql<{ role: StaffRole }[]>`SELECT role FROM public.user_roles WHERE user_id = ${userId}`;
  return rows.map((row) => row.role);
}
async function canExportData(userId: string) {
  if (canViewFinances(await rolesFor(userId))) return true;
  const sql=getDatabase(); const rows=await sql`SELECT 1 FROM public.staff_permissions WHERE user_id=${userId} AND permission='export_data' LIMIT 1`; return rows.length>0;
}

function canOperate(roles: StaffRole[]) {
  return roles.some((role) => ["super_admin", "support_staff", "technical_officer"].includes(role));
}
function canViewFinances(roles: StaffRole[]) {
  return roles.some((role) => role === "super_admin" || role === "technical_officer");
}
function canManageStaff(roles: StaffRole[]) {
  return roles.some((role) => role === "super_admin" || role === "technical_officer");
}
function canAssignStaffRoles(roles: StaffRole[]) {
  return roles.includes("super_admin");
}

export const adminOverview = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).handler(async ({ context }) => {
  const roles = await rolesFor(context.userId);
  if (!canOperate(roles)) throw new Error("This account does not have atelier access.");
  const sql = getDatabase();
  const financeAccess = canViewFinances(roles);
  const exportAccess = financeAccess || (await canExportData(context.userId));
  const [products, orders, leads, rates, articles, settings, customers, reportStatuses, finance, team] = await Promise.all([
    context.neon.from("products").select("*, product_variants(*)").order("sort"),
    financeAccess
      ? sql`SELECT id, status, customer_first_name, customer_last_name, customer_name, customer_email, customer_phone, address, destination_country, currency, total, paid_ngn, items, created_at FROM public.orders ORDER BY created_at DESC LIMIT 200`
      : sql`SELECT id, status, customer_first_name, customer_last_name, customer_name, customer_email, customer_phone, address, destination_country, jsonb_array_length(items) AS item_count, created_at FROM public.orders ORDER BY created_at DESC LIMIT 200`,
    context.neon.from("leads").select("*").order("created_at", { ascending: false }),
    context.neon.from("shipping_rates").select("*").order("max_weight_kg"),
    context.neon.from("articles").select("*").order("created_at", { ascending: false }),
    context.neon.from("atelier_settings").select("*").eq("id", "atelier").maybeSingle(),
    sql`SELECT DISTINCT ON (customer_email) customer_email, customer_first_name, customer_last_name, customer_name, customer_phone, address, destination_country, created_at AS last_order_at FROM public.orders WHERE customer_email IS NOT NULL ORDER BY customer_email, created_at DESC`,
    sql`SELECT status, count(*)::int AS count FROM public.orders GROUP BY status ORDER BY status`,
    financeAccess ? sql`SELECT currency, count(*)::int AS order_count, coalesce(sum(total), 0)::numeric AS gross_total, coalesce(sum(paid_ngn), 0)::numeric AS paid_ngn FROM public.orders WHERE status IN ('pending','processing','completed') GROUP BY currency ORDER BY currency` : Promise.resolve([]),
    canManageStaff(roles) ? sql`SELECT ur.user_id, array_agg(ur.role ORDER BY ur.role) AS roles, bool_or(sp.permission = 'export_data') AS can_export FROM public.user_roles ur LEFT JOIN public.staff_permissions sp ON sp.user_id=ur.user_id GROUP BY ur.user_id ORDER BY ur.user_id` : Promise.resolve([]),
  ]);
  for (const result of [products, leads, rates, articles, settings]) if (result.error) throw new Error("Atelier records could not be loaded.");
  const role: StaffRole = roles.includes("super_admin") ? "super_admin" : roles.includes("technical_officer") ? "technical_officer" : "support_staff";
  return {
    products: products.data ?? [],
    orders,
    leads: leads.data ?? [],
    rates: rates.data ?? [],
    articles: articles.data ?? [],
    settings: settings.data,
    customers,
    reportStatuses,
    finance: financeAccess ? finance : null,
    roles,
    role,
    canExport: exportAccess,
    team,
    canViewFinances: financeAccess,
    canManageStaff: canManageStaff(roles),
    canAssignRoles: canAssignStaffRoles(roles),
  };
});

export const exportAdminCsv = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ kind: z.enum(["customers", "report"]) }).parse(value)).handler(async ({ data, context }) => {
  const roles = await rolesFor(context.userId);
  if (!canOperate(roles)) throw new Error("Atelier staff access is required to export data.");
  const financeAccess=canViewFinances(roles);
  if (!financeAccess && !(await canExportData(context.userId))) throw new Error("Your role does not have permission to export files.");
  const sql = getDatabase();
  const records = data.kind === "customers"
    ? await sql`SELECT customer_first_name, customer_last_name, customer_email, customer_phone, address, destination_country, max(created_at) AS last_order_at, count(*)::int AS order_count FROM public.orders WHERE customer_email IS NOT NULL GROUP BY customer_first_name, customer_last_name, customer_email, customer_phone, address, destination_country ORDER BY last_order_at DESC`
    : financeAccess ? await sql`SELECT id, status, customer_first_name, customer_last_name, customer_email, currency, total, paid_ngn, payment_reference, created_at FROM public.orders ORDER BY created_at DESC` : await sql`SELECT id, status, customer_first_name, customer_last_name, customer_email, created_at FROM public.orders ORDER BY created_at DESC`;
  const headers = data.kind === "customers"
    ? ["first_name", "last_name", "email", "phone", "address", "country", "last_order_at", "order_count"]
    : financeAccess ? ["order_id", "status", "first_name", "last_name", "email", "currency", "total", "paid_ngn", "payment_reference", "created_at"] : ["order_id", "status", "first_name", "last_name", "email", "created_at"];
  const csv = [headers, ...records.map((record) => Object.values(record))]
    .map((row) => row.map((cell) => csvCell(cell)).join(","))
    .join("\r\n");
  return { filename: `${data.kind}-${new Date().toISOString().slice(0, 10)}.csv`, csv };
});

function csvCell(value: unknown): string {
  const text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

const variantInputSchema=z.object({id:uuid.optional(),sku:z.string().max(80).nullable().optional(),color_name:z.string().trim().min(1).max(80),color_hex:z.string().regex(/^#[a-fA-F0-9]{6}$/),images:z.array(imageUrl).max(20),image_public_ids:z.array(z.string().max(300)).max(20),stock_quantity:z.number().int().min(0).max(100000),fulfillment_model:z.enum(["inventory","production"])}).refine(v=>v.images.length>0,"Each color variant needs at least one photo").refine(v=>v.images.length===v.image_public_ids.length,"Product images are missing their Cloudinary IDs").refine(v=>v.fulfillment_model!=="inventory"||v.stock_quantity>0,"Ready-to-ship variants require positive stock");
const productSchema=z.object({id:uuid.optional(),name:text,slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200),description:z.string().max(10000),category:z.enum(["beaded-accessories","beaded-bags","beaded-bralet"]),dimensions:z.string().max(300),weight_kg:z.number().positive().max(100),production_days_min:z.number().int().min(1).max(365),production_days_max:z.number().int().min(1).max(365),fixed_prices:prices,price_currency:z.enum(["NGN","GHS","KES","ZAR","GBP","EUR","CAD","AUD","NZD","MXN","PHP","USD"]),discount_type:z.enum(["amount","percent"]).nullable(),discount_value:z.number().positive().max(1_000_000_000).nullable(),has_variants:z.boolean(),is_active:z.boolean(),is_best_seller:z.boolean(),default_images:z.array(imageUrl).max(20),default_image_public_ids:z.array(z.string().max(300)).max(20),variants:z.array(variantInputSchema).max(30)}).refine(p=>p.production_days_max>=p.production_days_min,"Maximum timeline must follow minimum").refine(p=>p.default_images.length===p.default_image_public_ids.length,"Product images are missing their Cloudinary IDs").refine(p=>p.has_variants?p.variants.length>0:p.variants.length===0,"Add at least one color variant or turn variants off").refine(p=>p.discount_type!==null?p.discount_value!==null:p.discount_value===null,"Choose one discount type and enter its value").refine(p=>p.discount_type!=="percent"||p.discount_value===null||p.discount_value<100,"Percentage discount must be below 100%").refine(p=>p.discount_type!=="amount"||p.discount_value===null||p.discount_value<(p.fixed_prices[p.price_currency]||Number.POSITIVE_INFINITY),"Amount discount must be less than the product price");
const variantSchema=z.object({id:uuid.optional(),product_id:uuid,color_name:text,color_hex:z.string().regex(/^#[a-fA-F0-9]{6}$/),images:z.array(imageUrl).max(20),image_public_ids:z.array(z.string().max(300)).max(20).optional(),sku:z.string().max(80).nullable().optional(),fulfillment_model:z.enum(["inventory","production"]),stock_quantity:z.number().int().min(0).max(100000)}).refine(v=>v.fulfillment_model!=="inventory"||v.stock_quantity>0,"Ready-to-ship variants require positive stock");
const rateSchema = z.object({ id: uuid.optional(), carrier: z.enum(["GUO", "DHL"]), zone: z.enum(["nigeria", "africa", "international"]), destination_country: z.string().regex(/^[A-Z]{2}$/), max_weight_kg: z.number().positive().max(1000), fixed_prices: prices, transit_days_min: z.number().int().min(1).max(365), transit_days_max: z.number().int().min(1).max(365) }).refine((rate) => rate.transit_days_max >= rate.transit_days_min, "Check destination and transit days");
const articleSchema = z.object({ id: uuid.optional(), title: text, slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(200), excerpt: z.string().max(1000), body: z.string().max(100000), cover_image: imageUrl.nullable(), meta_title: z.string().max(200), meta_description: z.string().max(300), published: z.boolean() });

async function assertOperator(userId: string) {
  if (!canOperate(await rolesFor(userId))) throw new Error("Forbidden");
}

function generatedSku(slug:string,variant?:string){const part=(variant?"-"+variant:"" ).normalize("NFKD").replace(/[^A-Za-z0-9]+/g,"-").replace(/^-|-$/g,"").toUpperCase().slice(0,18);return "BWB-"+slug.replace(/-/g,"").slice(0,8).toUpperCase()+part+"-"+randomBytes(3).toString("hex").toUpperCase();}

export const saveProduct=createServerFn({method:"POST"}).middleware([requireNeonAuth]).inputValidator((value:unknown)=>productSchema.parse(value)).handler(async({data,context})=>{
 await assertOperator(context.userId);const sql=getDatabase();
 return await sql.begin(async tx=>{
  let productId=data.id;let productSku:string;
  const fixed=JSON.stringify(data.fixed_prices);const discountCurrency=data.discount_type==="amount"?data.price_currency:null;
  if(productId){const rows=await tx`UPDATE public.products SET name=${data.name},slug=${data.slug},description=${data.description},category=${data.category},dimensions=${data.dimensions||null},weight_kg=${data.weight_kg},fixed_prices=${fixed}::jsonb,has_variants=${data.has_variants},discount_type=${data.discount_type},discount_value=${data.discount_value},discount_currency=${discountCurrency},is_active=${data.is_active},is_best_seller=${data.is_best_seller},production_days_min=${data.production_days_min},production_days_max=${data.production_days_max} WHERE id=${productId} RETURNING sku`;if(!rows.length)throw new Error("Product not found");productSku=rows[0]!["sku"]||generatedSku(data.slug);if(!rows[0]!["sku"])await tx`UPDATE public.products SET sku=${productSku} WHERE id=${productId}`;}
  else {productSku=generatedSku(data.slug);const rows=await tx`INSERT INTO public.products(name,slug,sku,description,category,fulfillment,production_days_min,production_days_max,dimensions,weight_kg,fixed_prices,has_variants,discount_type,discount_value,discount_currency,is_best_seller,is_active) VALUES(${data.name},${data.slug},${productSku},${data.description},${data.category},'ready',${data.production_days_min},${data.production_days_max},${data.dimensions||null},${data.weight_kg},${fixed}::jsonb,${data.has_variants},${data.discount_type},${data.discount_value},${discountCurrency},${data.is_best_seller},${data.is_active}) RETURNING id`;productId=rows[0]!["id"];}
const savedProductId=productId;if(!savedProductId)throw new Error("Product could not be saved");
  let draftVariants:Array<{id?:string|undefined;sku?:string|null|undefined;color_name:string;color_hex:string;images:string[];image_public_ids:string[];stock_quantity:number;fulfillment_model:"inventory"|"production"}>=data.has_variants?data.variants:[{color_name:"Standard",color_hex:"#C29B53",images:data.default_images,image_public_ids:data.default_image_public_ids,stock_quantity:0,fulfillment_model:"production"}];
  if(!data.has_variants){const standard=await tx`SELECT id,sku FROM public.product_variants WHERE product_id=${savedProductId} AND color_name='Standard' ORDER BY sort LIMIT 1`;if(standard[0])draftVariants=[{...draftVariants[0]!,id:standard[0]["id"],sku:standard[0]["sku"]}];}
  const returned:{id:string;sku:string|null}[]=[];
  const existing=await tx`SELECT id FROM public.product_variants WHERE product_id=${savedProductId}`;const keep=new Set(draftVariants.flatMap(v=>v.id?[v.id]:[]));
  for(const row of existing)if(!keep.has(row["id"]))await tx`DELETE FROM public.product_variants WHERE id=${row["id"]} AND product_id=${savedProductId}`;
  for(let sort=0;sort<draftVariants.length;sort++){const variant=draftVariants[sort];if(!variant)throw new Error("Variant is missing");const variantId=variant.id||randomUUID();let sku=variant.sku||generatedSku(data.slug,variant.color_name);if(variant.id&&!variant.sku){const saved=await tx`SELECT sku FROM public.product_variants WHERE id=${variantId} AND product_id=${savedProductId}`;if(saved[0]?.["sku"])sku=saved[0]["sku"];}
   const rows=await tx`INSERT INTO public.product_variants(id,product_id,color_name,sku,color_hex,images,image_public_ids,in_stock,stock_quantity,fulfillment_model,sort) VALUES(${variantId},${savedProductId},${variant.color_name},${sku},${variant.color_hex},${variant.images},${variant.image_public_ids},${variant.stock_quantity>0},${variant.stock_quantity},${variant.fulfillment_model},${sort}) ON CONFLICT(id) DO UPDATE SET color_name=EXCLUDED.color_name,color_hex=EXCLUDED.color_hex,images=EXCLUDED.images,image_public_ids=EXCLUDED.image_public_ids,in_stock=EXCLUDED.in_stock,stock_quantity=EXCLUDED.stock_quantity,fulfillment_model=EXCLUDED.fulfillment_model,sort=EXCLUDED.sort WHERE public.product_variants.product_id=EXCLUDED.product_id RETURNING id,sku`;if(!rows.length)throw new Error("Variant could not be saved under this product");returned.push({id:rows[0]!["id"],sku:rows[0]!["sku"]??sku});
  }
  return{id:savedProductId,sku:productSku,variants:returned};
 });
});
export const saveVariant = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => variantSchema.parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const { id, image_public_ids, ...rest } = data;
  const { error } = await context.neon.from("product_variants").upsert({ ...rest, image_public_ids: image_public_ids ?? [], ...(id ? { id } : {}) });
  if (error) throw new Error("Colour could not be saved");
  return { ok: true };
});
export const saveRate = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => rateSchema.parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const { error } = await context.neon.from("shipping_rates").upsert((({ id, ...rest }) => ({ ...rest, ...(id ? { id } : {}) }))(data));
  if (error) throw new Error("Shipping could not be saved");
  return { ok: true };
});
export const importShippingRates = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ rates: z.array(rateSchema).min(1).max(500) }).parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const { error } = await context.neon.from("shipping_rates").upsert(data.rates);
  if (error) throw new Error("Shipping rates could not be imported. Check the file and try again.");
  return { imported: data.rates.length };
});
export const saveArticle = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => articleSchema.parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const { error } = await context.neon.from("articles").upsert((({ id, ...rest }) => ({ ...rest, updated_at: new Date().toISOString(), ...(id ? { id } : {}) }))(data));
  if (error) throw new Error("Article could not be saved. Check the unique slug.");
  return { ok: true };
});

export const manageOrder = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ id: uuid, action: z.enum(["view", "complete"]) }).parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const sql = getDatabase();
  if (data.action === "view") {
    const rows = await sql`UPDATE public.orders SET status='processing', viewed_at=coalesce(viewed_at, now()) WHERE id=${data.id} AND status='pending' RETURNING id`;
    if (!rows.length) throw new Error("Only pending orders can be accepted for processing");
  } else {
    const rows = await sql`UPDATE public.orders SET status='completed', completed_at=now() WHERE id=${data.id} AND status='processing' RETURNING id`;
    if (!rows.length) throw new Error("Only processing orders can be marked complete");
  }
  return { ok: true, emailQueued: true };
});

export const saveSettings = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ pending_sla_hours: z.number().int().min(1).max(720), processing_sla_days: z.number().int().min(14).max(21), review_url: z.string().url().startsWith("https://").max(2048).or(z.literal("")) }).parse(value)).handler(async ({ data, context }) => {
  await assertOperator(context.userId);
  const { error } = await context.neon.from("atelier_settings").upsert({ id: "atelier", ...data });
  if (error) throw new Error("Settings could not be saved");
  return { ok: true };
});

export const setStaffPermission=createServerFn({method:"POST"}).middleware([requireNeonAuth]).inputValidator((v:unknown)=>z.object({user_id:z.string().trim().min(1).max(128),permission:z.literal("export_data"),grant:z.boolean()}).parse(v)).handler(async({data,context})=>{if(!canManageStaff(await rolesFor(context.userId))||data.user_id===context.userId)throw new Error("Only Super Admin or Technical Staff can change another staff member's export access.");if(data.grant&&!((await rolesFor(data.user_id)).includes("support_staff")))throw new Error("Only support staff can be granted this export permission.");const sql=getDatabase();if(data.grant)await sql`INSERT INTO public.staff_permissions(user_id,permission,granted_by) VALUES(${data.user_id},${data.permission},${context.userId}) ON CONFLICT(user_id,permission) DO NOTHING`;else await sql`DELETE FROM public.staff_permissions WHERE user_id=${data.user_id} AND permission=${data.permission}`;return{ok:true};});

export const assignStaff = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ user_id: z.string().trim().min(1).max(128), role: z.enum(["support_staff", "technical_officer"]), grant: z.boolean() }).parse(value)).handler(async ({ data, context }) => {
  if (!canAssignStaffRoles(await rolesFor(context.userId)) || data.user_id === context.userId) throw new Error("Only the Super Admin can assign staff roles, and they cannot change their own role.");
  const sql = getDatabase();
  if (data.grant) await sql`INSERT INTO public.user_roles (user_id, role) VALUES (${data.user_id}, ${data.role}) ON CONFLICT (user_id, role) DO NOTHING`;
  else await sql`DELETE FROM public.user_roles WHERE user_id=${data.user_id} AND role=${data.role}`;
  return { ok: true };
});

export const createStaffAccount = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ name: z.string().trim().min(1).max(200), email: z.string().trim().email().max(255).transform((email) => email.toLowerCase()), password: z.string().min(8).max(128), role: z.enum(["support_staff", "technical_officer"]) }).parse(value)).handler(async ({ data, context }) => {
  if (!canAssignStaffRoles(await rolesFor(context.userId))) throw new Error("Only the Super Admin can create staff accounts.");
  const authBaseUrl = process.env.NEON_AUTH_BASE_URL?.replace(/\/+$/, "");
  if (!authBaseUrl) throw new Error("Neon Auth server URL is not configured.");
  const response = await fetch(`${authBaseUrl}/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: data.name, email: data.email, password: data.password }),
  });
  const result = await response.json().catch(() => null) as { user?: { id?: unknown; email?: unknown }; message?: string } | null;
  if (!response.ok || typeof result?.user?.id !== "string") throw new Error("Could not create the staff account. Confirm that this email is not already registered and Neon Auth permits sign-up.");
  const sql = getDatabase();
  await sql`INSERT INTO public.user_roles (user_id, role) VALUES (${result.user.id}, ${data.role}) ON CONFLICT (user_id, role) DO NOTHING`;
  return { user_id: result.user.id, email: typeof result.user.email === "string" ? result.user.email : data.email, role: data.role };
});

export const createInvoice = createServerFn({ method: "POST" }).middleware([requireNeonAuth]).inputValidator((value: unknown) => z.object({ design: z.string().trim().min(1).max(2000), currency: z.enum(["NGN", "GHS", "KES", "ZAR", "GBP", "EUR", "CAD", "AUD", "NZD", "MXN", "PHP", "USD"]), country: z.string().regex(/^[A-Z]{2}$/), weight_kg: z.number().positive().max(100), price: z.number().positive().max(1_000_000_000), days: z.number().int().min(1).max(30) }).parse(value)).handler(async ({ data, context }) => {
  if (!canViewFinances(await rolesFor(context.userId))) throw new Error("Only the Super Admin and Technical Staff can create invoices.");
  const { days, ...invoice } = data;
  const { data: row, error } = await context.neon.from("custom_invoices").insert({ ...invoice, expires_at: new Date(Date.now() + days * 86400000).toISOString() }).select("token").single();
  if (error) throw new Error("Invoice could not be created");
  return row;
});
