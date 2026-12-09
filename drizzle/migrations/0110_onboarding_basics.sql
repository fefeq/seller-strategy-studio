-- specs/onboarding-v3 D1–D3: the three core answers (what, to whom, how) and the declared maturity, per person and company,
-- in the same row as the rest of the onboarding (same «Own onboarding in my company» policy, no new grants). A new session
-- starts at the core questions; existing sessions keep the step they are on.
ALTER TABLE public.onboarding_sessions ADD COLUMN IF NOT EXISTS basics jsonb;
ALTER TABLE public.onboarding_sessions ALTER COLUMN step SET DEFAULT 'basics';
COMMENT ON COLUMN public.onboarding_sessions.basics IS
  'onboarding-v3: {maturity: starting|sensing|documented|null, sells, buyer, how, prefilled?}. Solo cambia tono y lo que se precarga.';
