
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

-- first account ever created becomes the boutique admin
create or replace function public.handle_first_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_admin after insert on auth.users
for each row execute function public.handle_first_admin();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  category text not null default 'beaded-bags',
  fulfillment text not null default 'ready',
  production_days_min int not null default 7,
  production_days_max int not null default 15,
  dimensions text,
  weight_kg numeric not null default 0.5,
  price_ngn numeric not null default 0,
  price_gbp numeric not null default 0,
  price_eur numeric not null default 0,
  price_usd numeric not null default 0,
  is_best_seller boolean not null default false,
  is_active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "Public reads active products" on public.products for select to anon, authenticated using (is_active or public.has_role(auth.uid(), 'admin'));
create policy "Admins manage products" on public.products for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color_name text not null,
  color_hex text not null default '#C29B53',
  images text[] not null default '{}',
  in_stock boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.product_variants to anon, authenticated;
grant insert, update, delete on public.product_variants to authenticated;
grant all on public.product_variants to service_role;
alter table public.product_variants enable row level security;
create policy "Public reads variants" on public.product_variants for select to anon, authenticated using (true);
create policy "Admins manage variants" on public.product_variants for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  carrier text not null,
  zone text not null,
  max_weight_kg numeric not null,
  price_ngn numeric not null default 0,
  price_gbp numeric not null default 0,
  price_eur numeric not null default 0,
  price_usd numeric not null default 0
);
grant select on public.shipping_rates to anon, authenticated;
grant insert, update, delete on public.shipping_rates to authenticated;
grant all on public.shipping_rates to service_role;
alter table public.shipping_rates enable row level security;
create policy "Public reads rates" on public.shipping_rates for select to anon, authenticated using (true);
create policy "Admins manage rates" on public.shipping_rates for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'community',
  name text not null,
  email text,
  phone text,
  message text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
grant insert on public.leads to anon, authenticated;
grant select, delete on public.leads to authenticated;
grant all on public.leads to service_role;
alter table public.leads enable row level security;
create policy "Anyone can submit a lead" on public.leads for insert to anon, authenticated with check (char_length(name) between 1 and 200);
create policy "Admins read leads" on public.leads for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete leads" on public.leads for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default encode(gen_random_bytes(18), 'hex'),
  source text not null default 'cart',
  status text not null default 'awaiting_payment',
  currency text not null,
  items jsonb not null default '[]',
  subtotal numeric not null default 0,
  shipping numeric not null default 0,
  total numeric not null default 0,
  carrier text,
  destination_country text,
  weight_kg numeric,
  customer_name text,
  customer_email text,
  customer_phone text,
  address text,
  notes text,
  attribution text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Admins manage orders" on public.orders for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- storage policies
create policy "Public read product images" on storage.objects for select using (bucket_id in ('product-images','quote-references'));
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.has_role(auth.uid(), 'admin'));
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.has_role(auth.uid(), 'admin'));
create policy "Anyone uploads quote references" on storage.objects for insert to anon, authenticated with check (bucket_id = 'quote-references');

-- seed shipping matrix (editable by admin)
insert into public.shipping_rates (carrier, zone, max_weight_kg, price_ngn, price_gbp, price_eur, price_usd) values
('GUO','nigeria',1,5000,4,5,5),('GUO','nigeria',3,8500,6,7,8),('GUO','nigeria',10,15000,10,12,13),
('GUO','africa',1,25000,15,18,20),('GUO','africa',3,45000,25,30,32),('GUO','africa',10,90000,50,58,62),
('DHL','international',1,65000,35,40,45),('DHL','international',3,110000,60,70,75),('DHL','international',10,220000,120,140,150);

-- seed products
with p as (
  insert into public.products (slug,name,description,category,fulfillment,dimensions,weight_kg,price_ngn,price_gbp,price_eur,price_usd,is_best_seller,sort) values
  ('celestine-pearl-clutch','Celestine Pearl Clutch','A hand-beaded evening clutch woven with freshwater-look pearls and gilded seed beads, finished with a gold clasp.','beaded-bags','ready','22cm W x 13cm H x 6cm D',0.6,185000,145,170,185,true,1),
  ('regina-crystal-minaudiere','Regina Crystal Minaudière','Structured box bag encrusted bead by bead with faceted crystals. A statement for galas and receptions.','beaded-bags','made_to_order','18cm W x 11cm H x 5cm D',0.7,240000,190,220,240,true,2),
  ('alabaster-bridal-pouch','Alabaster Bridal Pouch','An ivory bridal pouch embroidered with pearls and bugle beads, sized for vows, lipstick and keepsakes.','beaded-bags','made_to_order','20cm W x 15cm H',0.4,165000,130,150,165,true,3),
  ('aurelia-woven-tote','Aurelia Woven Bead Tote','A day-to-evening beaded tote with a soft structure and chain handle.','beaded-bags','ready','30cm W x 24cm H x 9cm D',1.1,295000,230,265,290,false,4)
  returning id, slug
)
insert into public.product_variants (product_id,color_name,color_hex,images,in_stock,sort)
select id, v.color, v.hex, v.imgs, v.stock, v.s from p join (values
 ('celestine-pearl-clutch','Pearl Ivory','#F2EFEB',array['/products/clutch-ivory.jpg'],true,1),
 ('celestine-pearl-clutch','Royal Ultramarine','#142467',array['/products/clutch-blue.jpg'],true,2),
 ('celestine-pearl-clutch','Antique Gold','#C29B53',array['/products/clutch-gold.jpg'],false,3),
 ('regina-crystal-minaudiere','Antique Gold','#C29B53',array['/products/clutch-gold.jpg'],true,1),
 ('regina-crystal-minaudiere','Royal Ultramarine','#142467',array['/products/clutch-blue.jpg'],true,2),
 ('alabaster-bridal-pouch','Pearl Ivory','#F2EFEB',array['/products/clutch-ivory.jpg'],true,1),
 ('aurelia-woven-tote','Ink Noir','#16161D',array['/products/tote-noir.jpg'],true,1),
 ('aurelia-woven-tote','Antique Gold','#C29B53',array['/products/clutch-gold.jpg'],true,2)
) as v(slug,color,hex,imgs,stock,s) on v.slug = p.slug;
