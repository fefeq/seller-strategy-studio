-- Agent turn telemetry: one row per agent turn (channel, mode, provider, model, attempts, tokens, measured USD cost and outcome).
-- Diagnosis only: no prompt, answer or error text is stored, so no customer text lands here.
-- Records what was already applied to the database without a migration in this repo (read from the live catalog on
-- 2026-12-10). Re-runnable: every object is created only if missing, so on the live database it changes nothing.
CREATE TABLE IF NOT EXISTS public.agent_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  conversation_id uuid REFERENCES public.agent_conversations(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('app', 'telegram')),
  mode text NOT NULL CHECK (mode IN ('chat', 'interview')),
  provider text NOT NULL CHECK (provider IN ('openrouter', 'gemini', 'lovable', 'none')),
  model text CHECK (char_length(model) <= 200),
  attempts integer NOT NULL CHECK (attempts >= 0),
  steps integer CHECK (steps >= 0),
  duration_ms integer NOT NULL CHECK (duration_ms >= 0),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  cost_usd numeric CHECK (cost_usd >= 0),
  cost_kind text NOT NULL CHECK (cost_kind IN ('measured', 'unknown')),
  outcome text NOT NULL CHECK (outcome IN ('answered', 'proposed', 'empty', 'failed', 'refused')),
  error_status integer,
  proposed_count integer NOT NULL DEFAULT 0 CHECK (proposed_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((cost_kind = 'measured') = (cost_usd IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS agent_turns_org_idx ON public.agent_turns (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_turns_conversation_idx ON public.agent_turns (conversation_id);
GRANT SELECT, INSERT ON public.agent_turns TO authenticated;
GRANT ALL ON public.agent_turns TO service_role;
ALTER TABLE public.agent_turns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own turns read" ON public.agent_turns;
CREATE POLICY "own turns read" ON public.agent_turns FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_org_member(org_id));
DROP POLICY IF EXISTS "own turns insert" ON public.agent_turns;
CREATE POLICY "own turns insert" ON public.agent_turns FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_org_member(org_id));

-- Link tool calls and pending actions to their turn (no foreign key, as on the live database).
ALTER TABLE public.agent_tool_calls ADD COLUMN IF NOT EXISTS turn_id uuid;
ALTER TABLE public.agent_pending_actions ADD COLUMN IF NOT EXISTS turn_id uuid;
CREATE INDEX IF NOT EXISTS agent_tool_calls_turn_idx ON public.agent_tool_calls (turn_id);
CREATE INDEX IF NOT EXISTS agent_pending_actions_turn_idx ON public.agent_pending_actions (turn_id);
