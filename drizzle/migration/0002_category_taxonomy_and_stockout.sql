-- Product taxonomy and automatic inventory-to-production transition.
-- Apply only after reviewing the active PostgreSQL schema and current stock values.

-- The previous schema tracked only a boolean in_stock value. Do not guess
-- quantities from that flag; zero-stock variants switch to made-to-order below.

UPDATE public.products SET category = 'beaded-bags' WHERE category IN ('bags', 'bridal');
ALTER TABLE public.products ALTER COLUMN category SET DEFAULT 'beaded-bags';
ALTER TABLE public.products
  ADD CONSTRAINT products_category_allowed
  CHECK (category IN ('beaded-accessories', 'beaded-bags', 'beaded-bralet'));

CREATE OR REPLACE FUNCTION public.switch_empty_variant_to_production()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stock_quantity <= 0 AND NEW.fulfillment_model = 'inventory' THEN
    NEW.fulfillment_model := 'production';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS product_variants_switch_empty_to_production ON public.product_variants;
CREATE TRIGGER product_variants_switch_empty_to_production
BEFORE INSERT OR UPDATE OF stock_quantity, fulfillment_model ON public.product_variants
FOR EACH ROW EXECUTE FUNCTION public.switch_empty_variant_to_production();

UPDATE public.product_variants
SET fulfillment_model = 'production'
WHERE stock_quantity <= 0 AND fulfillment_model = 'inventory';

ALTER TABLE public.product_variants
  ADD CONSTRAINT product_variants_inventory_positive_stock
  CHECK (fulfillment_model <> 'inventory' OR stock_quantity > 0);