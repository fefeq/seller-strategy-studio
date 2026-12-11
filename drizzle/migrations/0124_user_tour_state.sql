-- specs/recorrido-guiado (D1, D7, S3): what the guided tour remembers about each person, one row per account, so
-- «No mostrar más» follows them to any device. No row = never seen; no backfill. Re-runnable.
-- Rollback: DROP TABLE public.user_tour_state; DROP FUNCTION public.set_user_tour_state_updated_at();
-- (only tour preferences are lost).
CREATE TABLE IF NOT EXISTS public.user_tour_state (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  seen_at timestamptz,
  dismissed_at timestamptz,
  last_step text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- A step id, not free text (review O1).
ALTER TABLE public.user_tour_state DROP CONSTRAINT IF EXISTS user_tour_state_last_step_length;
ALTER TABLE public.user_tour_state ADD CONSTRAINT user_tour_state_last_step_length
  CHECK (last_step IS NULL OR char_length(last_step) <= 64);
-- updated_at belongs to the database: now() on insert (default) and on every update.
CREATE OR REPLACE FUNCTION public.set_user_tour_state_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.set_user_tour_state_updated_at() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS user_tour_state_updated_at ON public.user_tour_state;
CREATE TRIGGER user_tour_state_updated_at BEFORE UPDATE ON public.user_tour_state
  FOR EACH ROW EXECUTE FUNCTION public.set_user_tour_state_updated_at();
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
