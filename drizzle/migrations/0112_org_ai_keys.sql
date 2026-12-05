-- specs/onboarding-v3 D5 (CA6–CA7): each company's own OpenRouter key (BYOK). The key is sealed with AES-GCM by server
-- code (src/lib/secret-box.server.ts, the PostHog pattern) before it reaches this table, and only server code with the
-- service role reads or writes it: no grant and no policy for anon or authenticated, so the browser can never select it.
-- Members read only whether there is a key and its state through org_ai_key_status(). Writing is the Owner's, checked in
-- the server functions (src/lib/ai-key.functions.ts).
CREATE TABLE public.org_ai_keys (
  org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'openrouter' CHECK (provider = 'openrouter'),
  key_sealed text NOT NULL CHECK (key_sealed LIKE 'v1:%'),
  status text NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'invalid', 'no_credit')),
  checked_at timestamptz NOT NULL DEFAULT now(),
  set_by uuid,
  set_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.org_ai_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.org_ai_keys TO service_role;
ALTER TABLE public.org_ai_keys ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (server code) touches the sealed key.

-- Safe state for members (never the key): one row when the company has a key, none otherwise.
CREATE OR REPLACE FUNCTION public.org_ai_key_status(_org uuid)
RETURNS TABLE (provider text, status text, checked_at timestamptz, set_by uuid, set_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT k.provider, k.status, k.checked_at, k.set_by, k.set_at
  FROM public.org_ai_keys k
  WHERE k.org_id = _org AND public.is_org_member(_org);
$$;
REVOKE ALL ON FUNCTION public.org_ai_key_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.org_ai_key_status(uuid) TO authenticated, service_role;
COMMENT ON TABLE public.org_ai_keys IS
  'onboarding-v3 D5: clave OpenRouter propia por empresa, sellada (v1:iv:ct). Solo service role. Sin respaldo de plataforma.';
