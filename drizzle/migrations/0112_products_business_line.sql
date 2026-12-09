-- specs/onboarding-v3 D7 (CA9): a product (the price you charge) belongs to a business line (what you sell and to whom).
-- Optional, same company only (composite key on business_lines(id, org_id), as segments do in 0095); deleting a line
-- leaves its products without a line, never deletes them. products keeps its policies: no new grants.
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS business_line_id uuid;
ALTER TABLE public.products ADD CONSTRAINT products_business_line_same_org
  FOREIGN KEY (business_line_id, org_id) REFERENCES public.business_lines(id, org_id) ON DELETE SET NULL (business_line_id);
CREATE INDEX IF NOT EXISTS products_business_line_idx ON public.products(business_line_id);
COMMENT ON COLUMN public.products.business_line_id IS
  'onboarding-v3 D7: línea de negocio del producto (null = sin línea). Misma empresa por la FK compuesta.';
