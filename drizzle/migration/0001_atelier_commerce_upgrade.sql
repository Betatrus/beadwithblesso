ALTER TABLE public.products ADD COLUMN fixed_prices jsonb NOT NULL DEFAULT '{}';
ALTER TABLE public.product_variants ADD COLUMN stock_quantity integer NOT NULL DEFAULT 0, ADD COLUMN fulfillment_model text NOT NULL DEFAULT 'production';
UPDATE public.product_variants SET fulfillment_model = CASE WHEN in_stock AND EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.fulfillment = 'ready') THEN 'inventory' ELSE 'production' END;
COMMENT ON COLUMN public.product_variants.in_stock IS 'DEPRECATED: fulfillment_model and stock_quantity determine current fulfillment';
ALTER TABLE public.shipping_rates ADD COLUMN fixed_prices jsonb NOT NULL DEFAULT '{}', ADD COLUMN destination_country text, ADD COLUMN transit_days_min integer, ADD COLUMN transit_days_max integer;
ALTER TABLE public.orders ADD COLUMN payment_reference text UNIQUE, ADD COLUMN paid_ngn numeric, ADD COLUMN paid_at timestamptz, ADD COLUMN viewed_at timestamptz, ADD COLUMN completed_at timestamptz, ADD COLUMN transit_days_min integer, ADD COLUMN transit_days_max integer;
CREATE TABLE public.payment_attempts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24),'hex'), reference text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'initialized', currency text NOT NULL, market text NOT NULL, items jsonb NOT NULL, subtotal numeric NOT NULL, shipping numeric NOT NULL, total numeric NOT NULL, amount_kobo bigint NOT NULL, fx_rate numeric NOT NULL, carrier text NOT NULL, destination_country text NOT NULL, weight_kg numeric NOT NULL, customer_name text NOT NULL, customer_email text NOT NULL, customer_phone text NOT NULL, address text NOT NULL, notes text, authorization_url text, order_id uuid REFERENCES public.orders(id), transit_days_min integer, transit_days_max integer, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.payment_attempts TO authenticated; GRANT ALL ON public.payment_attempts TO service_role;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read attempts" ON public.payment_attempts FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.articles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text NOT NULL UNIQUE, title text NOT NULL, excerpt text NOT NULL DEFAULT '', body text NOT NULL DEFAULT '', cover_image text, meta_title text, meta_description text, published boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.articles TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.articles TO authenticated; GRANT ALL ON public.articles TO service_role;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published articles" ON public.articles FOR SELECT TO anon, authenticated USING (published);
CREATE POLICY "Admin articles" ON public.articles FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.atelier_settings (id text PRIMARY KEY DEFAULT 'atelier', pending_sla_hours integer NOT NULL DEFAULT 48, processing_sla_days integer NOT NULL DEFAULT 21, whatsapp text, email text, review_url text);
GRANT SELECT, INSERT, UPDATE ON public.atelier_settings TO authenticated; GRANT ALL ON public.atelier_settings TO service_role;
ALTER TABLE public.atelier_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin settings" ON public.atelier_settings FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TABLE public.custom_invoices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24),'hex'), design text NOT NULL, currency text NOT NULL, country text NOT NULL, weight_kg numeric NOT NULL, price numeric NOT NULL, expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_invoices TO authenticated; GRANT ALL ON public.custom_invoices TO service_role;
ALTER TABLE public.custom_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin invoices" ON public.custom_invoices FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.handle_first_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN RETURN new; END $$;
COMMENT ON FUNCTION public.handle_first_admin() IS 'Automatic first-signup admin assignment retired; grant staff explicitly';
CREATE OR REPLACE FUNCTION public.finalize_payment(_reference text, _amount_kobo bigint) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.payment_attempts; oid uuid; item jsonb;
BEGIN
 SELECT * INTO a FROM public.payment_attempts WHERE reference = _reference FOR UPDATE;
 IF NOT FOUND OR a.amount_kobo <> _amount_kobo THEN RAISE EXCEPTION 'Payment mismatch'; END IF;
 IF a.order_id IS NOT NULL THEN RETURN a.order_id; END IF;
 INSERT INTO public.orders(token,source,status,currency,items,subtotal,shipping,total,carrier,destination_country,weight_kg,customer_name,customer_email,customer_phone,address,notes,payment_reference,paid_ngn,paid_at,transit_days_min,transit_days_max)
 VALUES(a.token,'paystack','pending',a.currency,a.items,a.subtotal,a.shipping,a.total,a.carrier,a.destination_country,a.weight_kg,a.customer_name,a.customer_email,a.customer_phone,a.address,a.notes,a.reference,a.amount_kobo/100.0,now(),a.transit_days_min,a.transit_days_max) RETURNING id INTO oid;
 FOR item IN SELECT value FROM jsonb_array_elements(a.items) ORDER BY value->>'variant_id' LOOP
  UPDATE public.product_variants SET stock_quantity = greatest(0,stock_quantity - (item->>'qty')::integer) WHERE id = (item->>'variant_id')::uuid AND fulfillment_model = 'inventory';
 END LOOP;
 UPDATE public.payment_attempts SET status='paid',order_id=oid WHERE id=a.id;
 RETURN oid;
END $$;
REVOKE ALL ON FUNCTION public.finalize_payment(text,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_payment(text,bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.view_order(_id uuid) RETURNS public.orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE o public.orders; BEGIN IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF; UPDATE public.orders SET status='processing',viewed_at=coalesce(viewed_at,now()) WHERE id=_id AND status='pending'; SELECT * INTO o FROM public.orders WHERE id=_id; RETURN o; END $$;
GRANT EXECUTE ON FUNCTION public.view_order(uuid) TO authenticated;