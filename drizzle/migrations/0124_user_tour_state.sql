-- specs/recorrido-guiado (D1, D7, S3): what the guided tour remembers about each person, one row per account, so
-- «No mostrar más» follows them to any device. No row = never seen; no backfill. Re-runnable.
-- Rollback: DROP TABLE public.user_tour_state; (only tour preferences are lost).
CREATE TABLE IF NOT EXISTS public.user_tour_state (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  seen_at timestamptz,
  dismissed_at timestamptz,
  last_step text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_tour_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.user_tour_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_tour_state TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_tour_state TO service_role;
DROP POLICY IF EXISTS "own tour state read" ON public.user_tour_state;
CREATE POLICY "own tour state read" ON public.user_tour_state
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "own tour state insert" ON public.user_tour_state;
CREATE POLICY "own tour state insert" ON public.user_tour_state
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "own tour state update" ON public.user_tour_state;
CREATE POLICY "own tour state update" ON public.user_tour_state
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
