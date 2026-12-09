-- specs/onboarding-v3 D14 (P4): the account profiles the onboarding ICP block proposes are kept as examples of the ICP,
-- not as rows in accounts and without a domain. A list of {name, why}; existing ICPs start with none. Same table, same
-- policies and audit trigger as the rest of icp_profiles. Existing accounts are not touched.
ALTER TABLE public.icp_profiles ADD COLUMN IF NOT EXISTS example_accounts jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.icp_profiles ADD CONSTRAINT icp_profiles_example_accounts_array
  CHECK (jsonb_typeof(example_accounts) = 'array' AND jsonb_array_length(example_accounts) <= 10);
COMMENT ON COLUMN public.icp_profiles.example_accounts IS
  'onboarding-v3 D14: ejemplos de cuenta del ICP [{name, why}], nunca cuentas ni dominios.';
