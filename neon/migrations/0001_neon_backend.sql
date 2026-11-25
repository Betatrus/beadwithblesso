-- Fresh Neon baseline. This is a Neon-specific schema; do not apply legacy
-- Supabase migrations or rely on Supabase auth/storage schemas.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.product_categories (
  slug text PRIMARY KEY CHECK (slug IN ('beaded-accessories', 'beaded-bags', 'beaded-bralet')),
  label text NOT NULL,
  sort_order integer NOT NULL UNIQUE
);
INSERT INTO public.product_categories (slug, label, sort_order) VALUES
  ('beaded-accessories', 'Beaded Accessories', 1),
  ('beaded-bags', 'Beaded Bags', 2),
  ('beaded-bralet', 'Beaded Bralet', 3)
ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order;

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('super_admin', 'support_staff', 'technical_officer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);
CREATE TABLE IF NOT EXISTS public.staff_permissions (
  user_id text NOT NULL, permission text NOT NULL CHECK (permission IN ('export_data')),
  granted_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id, permission)
);

CREATE OR REPLACE FUNCTION public.has_role(_user_id text, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE _role
    WHEN 'admin' THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
    WHEN 'financial' THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('super_admin', 'technical_officer'))
    ELSE EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
  END
$$;
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  sku text UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'beaded-bags' REFERENCES public.product_categories(slug),
  fulfillment text NOT NULL DEFAULT 'ready',
  production_days_min integer NOT NULL DEFAULT 10,
  production_days_max integer NOT NULL DEFAULT 15,
  dimensions text,
  weight_kg numeric NOT NULL DEFAULT 0.5 CHECK (weight_kg > 0),
  price_ngn numeric NOT NULL DEFAULT 0,
  price_gbp numeric NOT NULL DEFAULT 0,
  price_eur numeric NOT NULL DEFAULT 0,
  price_usd numeric NOT NULL DEFAULT 0,
  fixed_prices jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_best_seller boolean NOT NULL DEFAULT false,
  has_variants boolean NOT NULL DEFAULT true,
  discount_type text CHECK (discount_type IN ('amount', 'percent')),
  discount_value numeric CHECK (discount_value IS NULL OR discount_value > 0),
  discount_currency text,
  is_active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_name text NOT NULL,
  sku text UNIQUE,
  color_hex text NOT NULL DEFAULT '#C29B53',
  images text[] NOT NULL DEFAULT '{}',
  image_public_ids text[] NOT NULL DEFAULT '{}',
  in_stock boolean NOT NULL DEFAULT true,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity integer NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity),
  fulfillment_model text NOT NULL DEFAULT 'production' CHECK (fulfillment_model IN ('inventory', 'production')),
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (fulfillment_model <> 'inventory' OR stock_quantity - reserved_quantity > 0)
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sku text UNIQUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS has_variants boolean NOT NULL DEFAULT true;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_type text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_value numeric;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_currency text;
ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS sku text UNIQUE;
ALTER TABLE public.product_variants ADD COLUMN IF NOT EXISTS image_public_ids text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.switch_empty_variant_to_production()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.stock_quantity - NEW.reserved_quantity <= 0 AND NEW.fulfillment_model = 'inventory' THEN
    NEW.fulfillment_model := 'production';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS product_variants_switch_empty_to_production ON public.product_variants;
CREATE TRIGGER product_variants_switch_empty_to_production
BEFORE INSERT OR UPDATE OF stock_quantity, reserved_quantity, fulfillment_model ON public.product_variants
FOR EACH ROW EXECUTE FUNCTION public.switch_empty_variant_to_production();

CREATE TABLE IF NOT EXISTS public.shipping_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier text NOT NULL CHECK (carrier IN ('GUO', 'DHL')),
  zone text NOT NULL,
  destination_country text,
  max_weight_kg numeric NOT NULL CHECK (max_weight_kg > 0),
  price_ngn numeric NOT NULL DEFAULT 0,
  price_gbp numeric NOT NULL DEFAULT 0,
  price_eur numeric NOT NULL DEFAULT 0,
  price_usd numeric NOT NULL DEFAULT 0,
  fixed_prices jsonb NOT NULL DEFAULT '{}'::jsonb,
  transit_days_min integer,
  transit_days_max integer
);

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'community',
  name text NOT NULL,
  email text,
  phone text,
  message text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number bigint GENERATED BY DEFAULT AS IDENTITY UNIQUE,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(18), 'hex'),
  source text NOT NULL DEFAULT 'paystack',
  status text NOT NULL DEFAULT 'pending',
  currency text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  carrier text,
  destination_country text,
  weight_kg numeric,
  customer_first_name text,
  customer_last_name text,
  customer_name text,
  customer_email text,
  customer_phone text,
  address text,
  notes text,
  attribution text,
  payment_reference text UNIQUE,
  paid_ngn numeric,
  paid_at timestamptz,
  viewed_at timestamptz,
  completed_at timestamptz,
  transit_days_min integer,
  transit_days_max integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  reference text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'initialized',
  currency text NOT NULL,
  market text NOT NULL,
  items jsonb NOT NULL,
  subtotal numeric NOT NULL,
  shipping numeric NOT NULL,
  total numeric NOT NULL,
  amount_kobo bigint NOT NULL,
  fx_rate numeric NOT NULL,
  carrier text NOT NULL,
  destination_country text NOT NULL,
  weight_kg numeric NOT NULL,
  customer_first_name text NOT NULL,
  customer_last_name text NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  address text NOT NULL,
  notes text,
  authorization_url text,
  order_id uuid REFERENCES public.orders(id),
  transit_days_min integer,
  transit_days_max integer,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 minutes'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS orders_order_number_key ON public.orders(order_number);

CREATE TABLE IF NOT EXISTS public.order_email_outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN ('received', 'processing', 'completed')),
  recipient_email text NOT NULL,
  customer_name text NOT NULL,
  order_token text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, event)
);
CREATE INDEX IF NOT EXISTS order_email_outbox_due_idx ON public.order_email_outbox (available_at, created_at) WHERE status = 'pending';

CREATE OR REPLACE FUNCTION public.enqueue_order_email()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE email_event text;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' AND NEW.paid_at IS NOT NULL AND NEW.payment_reference IS NOT NULL THEN email_event := 'received';
  ELSIF TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('processing', 'completed') AND NEW.paid_at IS NOT NULL AND NEW.payment_reference IS NOT NULL THEN email_event := NEW.status;
  ELSE RETURN NEW;
  END IF;
  IF NEW.customer_email IS NOT NULL AND length(trim(NEW.customer_email)) > 0 THEN
    INSERT INTO public.order_email_outbox(order_id, event, recipient_email, customer_name, order_token)
    VALUES (NEW.id, email_event, NEW.customer_email, coalesce(nullif(trim(NEW.customer_name), ''), 'Customer'), NEW.token)
    ON CONFLICT (order_id, event) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orders_enqueue_email ON public.orders;
CREATE TRIGGER orders_enqueue_email AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.enqueue_order_email();

-- Called only after the application has verified a successful Paystack webhook signature,
-- transaction status, currency, reference, and amount. This function atomically creates
-- the paid order, deducts ready-to-ship stock, and lets the email trigger enqueue receipt.
CREATE OR REPLACE FUNCTION public.finalize_payment(_reference text, _amount_kobo bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  attempt public.payment_attempts;
  new_order_id uuid;
  item jsonb;
  variant public.product_variants;
  quantity integer;
BEGIN
  SELECT * INTO attempt FROM public.payment_attempts WHERE reference = _reference FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment attempt not found'; END IF;
  IF attempt.order_id IS NOT NULL THEN RETURN attempt.order_id; END IF;
  IF attempt.status <> 'initialized' OR _amount_kobo <= 0 OR attempt.amount_kobo <> _amount_kobo THEN
    RAISE EXCEPTION 'Payment status or amount does not match';
  END IF;

  INSERT INTO public.orders(token,source,status,currency,items,subtotal,shipping,total,carrier,destination_country,weight_kg,
    customer_first_name,customer_last_name,customer_name,customer_email,customer_phone,address,notes,payment_reference,paid_ngn,paid_at,transit_days_min,transit_days_max)
  VALUES(attempt.token,'paystack','pending',attempt.currency,attempt.items,attempt.subtotal,attempt.shipping,attempt.total,attempt.carrier,
    attempt.destination_country,attempt.weight_kg,attempt.customer_first_name,attempt.customer_last_name,attempt.customer_name,
    attempt.customer_email,attempt.customer_phone,attempt.address,attempt.notes,attempt.reference,_amount_kobo / 100.0,now(),
    attempt.transit_days_min,attempt.transit_days_max)
  RETURNING id INTO new_order_id;

  FOR item IN SELECT value FROM jsonb_array_elements(attempt.items) LOOP
    quantity := greatest(1, coalesce((item->>'qty')::integer, (item->>'quantity')::integer, 1));
    SELECT * INTO variant FROM public.product_variants WHERE id = (item->>'variant_id')::uuid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Order variant not found'; END IF;
    IF variant.fulfillment_model = 'inventory' THEN
      IF variant.stock_quantity - variant.reserved_quantity < quantity THEN RAISE EXCEPTION 'Insufficient inventory for variant %', variant.id; END IF;
      UPDATE public.product_variants SET stock_quantity = stock_quantity - quantity WHERE id = variant.id;
    END IF;
  END LOOP;

  UPDATE public.payment_attempts SET status='paid', order_id=new_order_id WHERE id=attempt.id;
  RETURN new_order_id;
END $$;
REVOKE ALL ON FUNCTION public.finalize_payment(text,bigint) FROM PUBLIC, anonymous, authenticated;
CREATE TABLE IF NOT EXISTS public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, title text NOT NULL,
  excerpt text NOT NULL DEFAULT '', body text NOT NULL DEFAULT '', cover_image text,
  meta_title text, meta_description text, published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.atelier_settings (
  id text PRIMARY KEY DEFAULT 'atelier', pending_sla_hours integer NOT NULL DEFAULT 48,
  processing_sla_days integer NOT NULL DEFAULT 21, whatsapp text, email text, review_url text
);
CREATE TABLE IF NOT EXISTS public.custom_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  design text NOT NULL, currency text NOT NULL, country text NOT NULL, weight_kg numeric NOT NULL,
  price numeric NOT NULL, expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_email_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atelier_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY products_public_read ON public.products FOR SELECT TO anonymous, authenticated USING (is_active OR public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY products_staff_manage ON public.products FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY variants_public_read ON public.product_variants FOR SELECT TO anonymous, authenticated USING (true);
CREATE POLICY variants_staff_manage ON public.product_variants FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY rates_public_read ON public.shipping_rates FOR SELECT TO anonymous, authenticated USING (true);
CREATE POLICY rates_staff_manage ON public.shipping_rates FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY articles_public_read ON public.articles FOR SELECT TO anonymous, authenticated USING (published OR public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY articles_staff_manage ON public.articles FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY leads_public_insert ON public.leads FOR INSERT TO anonymous, authenticated WITH CHECK (char_length(name) BETWEEN 1 AND 200);
CREATE POLICY leads_staff_read ON public.leads FOR SELECT TO authenticated USING (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY orders_staff_manage ON public.orders FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY settings_staff_manage ON public.atelier_settings FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'admin'));
CREATE POLICY invoices_finance_manage ON public.custom_invoices FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'financial')) WITH CHECK (public.has_role(auth.user_id()::text, 'financial'));
CREATE POLICY roles_self_read ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.user_id()::text OR public.has_role(auth.user_id()::text, 'super_admin'));
CREATE POLICY staff_permissions_super_admin ON public.staff_permissions FOR ALL TO authenticated USING (public.has_role(auth.user_id()::text, 'super_admin')) WITH CHECK (public.has_role(auth.user_id()::text, 'super_admin'));

GRANT USAGE ON SCHEMA public TO anonymous, authenticated;
GRANT SELECT ON public.product_categories, public.products, public.product_variants, public.shipping_rates, public.articles TO anonymous, authenticated;
GRANT INSERT ON public.leads TO anonymous, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

CREATE OR REPLACE FUNCTION public.view_order(_id uuid) RETURNS public.orders
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE result public.orders;
BEGIN
  IF NOT public.has_role(auth.user_id()::text, 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE public.orders SET status = 'processing', viewed_at = coalesce(viewed_at, now()) WHERE id = _id AND status = 'pending';
  SELECT * INTO result FROM public.orders WHERE id = _id;
  RETURN result;
END $$;
GRANT EXECUTE ON FUNCTION public.view_order(uuid) TO authenticated;


-- Order values and payment records are served only by role-checked server functions.
REVOKE ALL ON public.orders, public.payment_attempts, public.order_email_outbox FROM anonymous, authenticated;

