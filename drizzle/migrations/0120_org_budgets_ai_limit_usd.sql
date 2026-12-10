-- Monthly AI cap in USD per company (specs/tope-ia-usd, D1). Apart from monthly_limit (EUR), which it does not touch.
-- Null = no cap. RLS is the one of 0041: members read, only the Owner writes.
ALTER TABLE public.org_budgets ADD COLUMN IF NOT EXISTS ai_monthly_limit_usd numeric CHECK (ai_monthly_limit_usd IS NULL OR ai_monthly_limit_usd >= 0);
