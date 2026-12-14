-- specs/sugerencia-resultado (F-024, D2, D5, D6, D7; plan-tecnico.md with O1–O11 of Oli): the outcome of a suggestion
-- («Capturar resultado») is stored per company instead of only in the browser. One row per suggestion; the last person who
-- marks it wins (D6). It is recorded only on an accepted suggestion: status 'approved' or 'resolved' (D5). Nothing is
-- deleted from the browser: undo sets outcome to NULL and the row stays (D2). The browser writes through
-- record_suggestion_outcome (and the local migration with INSERT … ON CONFLICT (suggestion_id) DO NOTHING, O11); team
-- Métricas reads only aggregates through suggestion_outcome_counts. suggestions and its grants/policies are not touched
-- (ADR-001, 0013, 0118). No backfill. Re-runnable. Verified on PGlite: src/lib/suggestion-outcomes.pg.test.ts.
-- ORDER: apply this (with a photo of the privileges before and after: the table, the three functions) BEFORE publishing
-- the code that calls it.
-- ROLLBACK (manual, a NEW migration at the end of the journal; it deletes what was marked, so it needs Marcelo's OK):
--   DROP FUNCTION IF EXISTS public.suggestion_outcome_counts(uuid, timestamptz, timestamptz);
--   DROP FUNCTION IF EXISTS public.record_suggestion_outcome(uuid, text, boolean);
--   DROP TABLE IF EXISTS public.suggestion_outcomes;
--   DROP FUNCTION IF EXISTS public.suggestion_outcomes_guard();
CREATE TABLE IF NOT EXISTS public.suggestion_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  suggestion_id uuid NOT NULL REFERENCES public.suggestions(id) ON DELETE CASCADE,
  outcome text CHECK (outcome IN ('replied', 'objection', 'meeting', 'no_reply')),
  draft_edited boolean NOT NULL DEFAULT false,
  recorded_by uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT suggestion_outcomes_suggestion_id_key UNIQUE (suggestion_id)
);
CREATE INDEX IF NOT EXISTS suggestion_outcomes_org_recorded_idx
  ON public.suggestion_outcomes (org_id, recorded_at DESC);

-- The database owns org_id, recorded_by, recorded_at (on insert from a session), updated_by and updated_at.
-- SECURITY INVOKER: the suggestion is read with the RLS of whoever writes, so a suggestion they cannot see does not exist
-- (O1). With a session (auth.uid() not NULL): recorded_by is that person and recorded_at stays between the suggestion's
-- created_at and now() (O6). On UPDATE the row never moves to another suggestion and keeps its company (review 2, O4);
-- with a session, a new outcome makes that person the author with the current time. The same outcome marked again makes
-- them the author only through record_suggestion_outcome (D6/O9), which flags its own UPDATE with the transaction-local
-- setting nokko.outcome_record; a direct UPDATE that changes nothing keeps author and date (review 2, O1). Undo (outcome
-- NULL) keeps the previous author. Without a session (service_role, SQL editor) what is given stays. draft_edited never
-- goes back from true to false, whoever corrects the outcome and through any path (D12).
-- Why the flag is safe (as 0073): the browser cannot set nokko.outcome_record. PostgREST only runs the functions of the
-- exposed schema and has no way to run set_config or SET, and no function executable by authenticated runs dynamic SQL or
-- set_config with a variable name (src/lib/AGENTS.md; checked in src/lib/suggestion-outcomes.pg.test.ts). It is
-- transaction-local and record_suggestion_outcome switches it off right after its one UPDATE. Even if forged, it would only
-- re-sign as author a row that person may already mark through record_suggestion_outcome.
CREATE OR REPLACE FUNCTION public.suggestion_outcomes_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  uid uuid := auth.uid();
  s_org uuid;
  s_created timestamptz;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT s.org_id, s.created_at INTO s_org, s_created
      FROM public.suggestions s WHERE s.id = NEW.suggestion_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La sugerencia no existe o no la puedes ver.' USING ERRCODE = '42501';
    END IF;
    NEW.org_id := s_org;
    IF uid IS NOT NULL THEN
      NEW.recorded_by := uid;
      NEW.recorded_at := greatest(s_created, least(coalesce(NEW.recorded_at, now()), now()));
    END IF;
    NEW.updated_by := coalesce(uid, NEW.updated_by);
    NEW.updated_at := now();
    RETURN NEW;
  END IF;
  IF NEW.suggestion_id IS DISTINCT FROM OLD.suggestion_id THEN
    RAISE EXCEPTION 'Un resultado no cambia de sugerencia.' USING ERRCODE = '42501';
  END IF;
  NEW.org_id := OLD.org_id;
  NEW.draft_edited := OLD.draft_edited OR NEW.draft_edited; -- D12: never back from true to false
  NEW.updated_by := coalesce(uid, NEW.updated_by);
  NEW.updated_at := now();
  IF uid IS NOT NULL AND NEW.outcome IS NOT NULL
     AND (NEW.outcome IS DISTINCT FROM OLD.outcome
          OR coalesce(current_setting('nokko.outcome_record', true), '') = 'on') THEN
    NEW.recorded_by := uid;
    NEW.recorded_at := now();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.suggestion_outcomes_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS suggestion_outcomes_guard ON public.suggestion_outcomes;
CREATE TRIGGER suggestion_outcomes_guard BEFORE INSERT OR UPDATE ON public.suggestion_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.suggestion_outcomes_guard();

-- Privileges. anon: nothing. authenticated: read; insert only the columns a person chooses; update only the outcome and
-- the «edited» mark; no delete (undo = outcome NULL). org_id is never written by a person: the trigger sets it.
ALTER TABLE public.suggestion_outcomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.suggestion_outcomes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.suggestion_outcomes TO authenticated;
GRANT INSERT (suggestion_id, outcome, draft_edited, recorded_at) ON TABLE public.suggestion_outcomes TO authenticated;
GRANT UPDATE (outcome, draft_edited) ON TABLE public.suggestion_outcomes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.suggestion_outcomes TO service_role;

-- Policies: always the current company and membership (O5, as 0013). «Sees the suggestion» is an EXISTS on suggestions
-- with every column qualified by its table (O1), run with the RLS of suggestions (0013: own, unassigned or, for Owner and
-- Sales Leader, all). «Accepted» is checked inside the same EXISTS (O8).
DROP POLICY IF EXISTS "outcomes read" ON public.suggestion_outcomes;
CREATE POLICY "outcomes read" ON public.suggestion_outcomes FOR SELECT TO authenticated
  USING (
    suggestion_outcomes.org_id = public.current_org()
    AND public.is_org_member(suggestion_outcomes.org_id)
    AND (
      suggestion_outcomes.recorded_by = auth.uid()
      OR public.has_org_role(suggestion_outcomes.org_id, 'owner')
      OR public.has_org_role(suggestion_outcomes.org_id, 'sales_leader')
      OR EXISTS (
        SELECT 1 FROM public.suggestions s
        WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id
      )
    )
  );
DROP POLICY IF EXISTS "outcomes insert" ON public.suggestion_outcomes;
CREATE POLICY "outcomes insert" ON public.suggestion_outcomes FOR INSERT TO authenticated
  WITH CHECK (
    suggestion_outcomes.org_id = public.current_org()
    AND public.is_org_member(suggestion_outcomes.org_id)
    AND EXISTS (
      SELECT 1 FROM public.suggestions s
      WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id
        AND s.status IN ('approved', 'resolved')
    )
  );
DROP POLICY IF EXISTS "outcomes update" ON public.suggestion_outcomes;
CREATE POLICY "outcomes update" ON public.suggestion_outcomes FOR UPDATE TO authenticated
  USING (
    suggestion_outcomes.org_id = public.current_org()
    AND public.is_org_member(suggestion_outcomes.org_id)
    AND EXISTS (
      SELECT 1 FROM public.suggestions s
      WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id
    )
  )
  WITH CHECK (
    suggestion_outcomes.org_id = public.current_org()
    AND public.is_org_member(suggestion_outcomes.org_id)
    AND EXISTS (
      SELECT 1 FROM public.suggestions s
      WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id
    )
    AND (
      suggestion_outcomes.outcome IS NULL
      OR EXISTS (
        SELECT 1 FROM public.suggestions s
        WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id
          AND s.status IN ('approved', 'resolved')
      )
    )
  );

-- The browser's only write (O3, S10): mark (insert if missing, then update) or undo (p_outcome NULL: update only).
-- SECURITY INVOKER: every grant, policy and the trigger apply as for a direct write. No row changed → 42501.
CREATE OR REPLACE FUNCTION public.record_suggestion_outcome(p_suggestion uuid, p_outcome text, p_edited boolean)
RETURNS public.suggestion_outcomes
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  r public.suggestion_outcomes;
BEGIN
  IF p_outcome IS NOT NULL THEN
    INSERT INTO public.suggestion_outcomes (suggestion_id, outcome, draft_edited)
      VALUES (p_suggestion, p_outcome, coalesce(p_edited, false))
      ON CONFLICT (suggestion_id) DO NOTHING;
  END IF;
  PERFORM set_config('nokko.outcome_record', 'on', true); -- transaction-local; read by suggestion_outcomes_guard
  UPDATE public.suggestion_outcomes o
     SET outcome = p_outcome, draft_edited = o.draft_edited OR coalesce(p_edited, false)
   WHERE o.suggestion_id = p_suggestion
  RETURNING o.* INTO r;
  PERFORM set_config('nokko.outcome_record', 'off', true); -- only that one UPDATE is flagged
  IF r.id IS NULL THEN
    RAISE EXCEPTION 'No puedes registrar el resultado de esta sugerencia.' USING ERRCODE = '42501';
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.record_suggestion_outcome(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_suggestion_outcome(uuid, text, boolean) TO authenticated, service_role;

-- Team Métricas (D4, D6): counts only, never rows, so nobody reads outcomes of suggestions they cannot see.
-- SECURITY DEFINER, so membership of p_org is required (else 42501). Both sides are pinned to p_org (O1); «accepted»
-- uses the same rule as the policies (O2); undone outcomes (NULL) are not counted. Period in whole days (review 2, O3):
-- date_trunc('day', p_from) <= recorded_at < date_trunc('day', p_to), in the database time zone; an open end when NULL.
CREATE OR REPLACE FUNCTION public.suggestion_outcome_counts(p_org uuid, p_from timestamptz, p_to timestamptz)
RETURNS TABLE (outcome text, accepted boolean, n integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_org IS NULL OR NOT public.is_org_member(p_org) THEN
    RAISE EXCEPTION 'No perteneces a esta empresa.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT o.outcome, (s.status IN ('approved', 'resolved')), count(*)::integer
      FROM public.suggestion_outcomes o
      JOIN public.suggestions s ON s.id = o.suggestion_id
     WHERE o.org_id = p_org AND s.org_id = p_org
       AND o.outcome IS NOT NULL
       AND (p_from IS NULL OR o.recorded_at >= date_trunc('day', p_from))
       AND (p_to IS NULL OR o.recorded_at < date_trunc('day', p_to))
     GROUP BY o.outcome, (s.status IN ('approved', 'resolved'));
END $$;
REVOKE ALL ON FUNCTION public.suggestion_outcome_counts(uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggestion_outcome_counts(uuid, timestamptz, timestamptz) TO authenticated, service_role;
