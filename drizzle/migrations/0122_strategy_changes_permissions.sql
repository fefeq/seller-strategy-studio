-- specs/cola-unica D26 (findings O-012, O-013 and the rest of O-014): who may create and read a pending strategy change.
-- Verified on PGlite: src/lib/strategy-changes-permissions.pg.test.ts. No table, column or row changes. Re-runnable.
--   * `authenticated` no longer inserts into strategy_changes: a row is born only through create_strategy_change, always
--     pending, and only when it says what its accepted suggestion says (0118: only the server writes `strategy`).
--   * Only who decides a change reads it: owner and sales_leader all of them, deal desk those of products (D19).
--   * Updating takes the same role on the old row and on the new one, and a signed-in person only moves a change along:
--     what was proposed never changes, so an «applied» row cannot be forged by editing one (O-014).
--   * decide_strategy_suggestion (same signature) no longer believes p_by from a signed-in person, and accepting a
--     strategy change takes the role that creates its proposal.
-- ORDER: apply this and publish the code back to back. The published code inserts directly and the new code calls the
-- function, so in between, accepting a strategy change leaves it accepted without its proposal.

REVOKE INSERT ON public.strategy_changes FROM anon, authenticated;
DROP POLICY IF EXISTS "org insert" ON public.strategy_changes;

DROP POLICY IF EXISTS "org read" ON public.strategy_changes;
CREATE POLICY "org read" ON public.strategy_changes FOR SELECT TO authenticated
  USING (org_id = public.current_org() AND (public.has_org_role(org_id, 'owner') OR public.has_org_role(org_id, 'sales_leader') OR (target_table = 'products' AND public.has_org_role(org_id, 'deal_desk'))));

-- 0070 checked only the company on the new row.
DROP POLICY IF EXISTS "leaders update" ON public.strategy_changes;
CREATE POLICY "leaders update" ON public.strategy_changes FOR UPDATE TO authenticated
  USING (org_id = public.current_org() AND (public.has_org_role(org_id, 'owner') OR public.has_org_role(org_id, 'sales_leader') OR (target_table = 'products' AND public.has_org_role(org_id, 'deal_desk'))))
  WITH CHECK (org_id = public.current_org() AND (public.has_org_role(org_id, 'owner') OR public.has_org_role(org_id, 'sales_leader') OR (target_table = 'products' AND public.has_org_role(org_id, 'deal_desk'))));

-- The writes of strategy-execute-core.ts and nothing else: apply (pending → applied, with the window and what was there),
-- its roll back when the target could not be written (applied → pending, all of it cleared), the seal of a create (the id
-- and clock of the new record), reject and «done by hand» (from pending) and undo (applied → undone).
-- Only for the browser roles, as the guard of 0073: an operator can still repair a row.
CREATE OR REPLACE FUNCTION public.strategy_changes_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  moved boolean := NEW.status IS DISTINCT FROM OLD.status;
  applying boolean := OLD.status = 'pending' AND NEW.status = 'applied';
  sealing boolean := OLD.status = 'applied' AND NEW.status = 'applied' AND OLD.op = 'create' AND OLD.target_id IS NULL AND NEW.target_id IS NOT NULL;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF (NEW.id, NEW.org_id, NEW.suggestion_id, NEW.element, NEW.op, NEW.target_table, NEW."values", NEW.base, NEW.created_by, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.org_id, OLD.suggestion_id, OLD.element, OLD.op, OLD.target_table, OLD."values", OLD.base, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'strategy_changes: what was proposed cannot change' USING ERRCODE = '42501';
  END IF;
  IF NEW.target_id IS DISTINCT FROM OLD.target_id AND NOT sealing THEN
    RAISE EXCEPTION 'strategy_changes: the target cannot change' USING ERRCODE = '42501';
  END IF;
  IF moved AND NOT ((OLD.status = 'pending' AND NEW.status IN ('applied', 'rejected', 'done_by_hand'))
                 OR (OLD.status = 'applied' AND NEW.status IN ('undone', 'pending'))) THEN
    RAISE EXCEPTION 'strategy_changes: a % change cannot become %', OLD.status, NEW.status USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'applied' AND NEW.status = 'pending' THEN
    IF num_nonnulls(NEW.previous, NEW.applied_at, NEW.undo_until, NEW.decided_by, NEW.decided_at) > 0 THEN
      RAISE EXCEPTION 'strategy_changes: a rolled back change keeps nothing of the attempt' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT applying AND (NEW.previous IS DISTINCT FROM OLD.previous
     OR (NOT sealing AND (NEW.applied_at, NEW.undo_until) IS DISTINCT FROM (OLD.applied_at, OLD.undo_until))) THEN
    RAISE EXCEPTION 'strategy_changes: what undo reads is written when applying' USING ERRCODE = '42501';
  END IF;
  IF NOT moved AND (NEW.decided_by, NEW.decided_at) IS DISTINCT FROM (OLD.decided_by, OLD.decided_at) THEN
    RAISE EXCEPTION 'strategy_changes: who decided is written with the decision' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS strategy_changes_guard ON public.strategy_changes;
CREATE TRIGGER strategy_changes_guard BEFORE UPDATE ON public.strategy_changes
  FOR EACH ROW EXECUTE FUNCTION public.strategy_changes_guard();

-- SECURITY DEFINER because the caller has no INSERT: every check the table's policies made, and the ones RLS cannot make,
-- are written here. Who acts is auth.uid(); only the privileged client (Telegram), which has none, names the person in
-- p_by, and that person's role is checked all the same. In a SECURITY DEFINER function current_user is the owner, so the
-- caller's role is read from the `role` setting (SET ROLE, which PostgREST does on every request).
CREATE OR REPLACE FUNCTION public.create_strategy_change(
  p_org_id uuid, p_suggestion_id uuid, p_op text, p_target_table text, p_target_id uuid, p_values jsonb, p_base jsonb, p_by uuid
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  actor uuid := auth.uid();
  roles text[];
  leader boolean;
  s record;
  ch jsonb;
  tbl text;
  current_row jsonb;
  base_now jsonb := '{}'::jsonb;
  new_id uuid;
BEGIN
  IF actor IS NULL AND current_setting('role', true) = 'service_role' THEN actor := p_by; END IF;
  IF actor IS NULL OR (p_by IS NOT NULL AND p_by <> actor) THEN
    RAISE EXCEPTION 'create_strategy_change: p_by must be the signed-in person' USING ERRCODE = '42501';
  END IF;

  SELECT array_agg(m.role::text) INTO roles FROM public.org_members m WHERE m.org_id = p_org_id AND m.user_id = actor;
  IF roles IS NULL THEN
    RAISE EXCEPTION 'create_strategy_change: not a member of this company' USING ERRCODE = '42501';
  END IF;
  leader := roles && ARRAY['owner','sales_leader'];

  SELECT g.status, g.user_id, g.detector, g.strategy INTO s
    FROM public.suggestions g WHERE g.id = p_suggestion_id AND g.org_id = p_org_id;
  -- Members see their own and unassigned suggestions, leaders all of them (0013).
  IF NOT FOUND OR NOT (leader OR s.user_id IS NULL OR s.user_id = actor) THEN
    RAISE EXCEPTION 'create_strategy_change: suggestion not found' USING ERRCODE = '42501';
  END IF;
  ch := s.strategy->'change';
  tbl := ch->>'table'; -- what the suggestion changes decides the role, never what the caller says
  -- Leaders decide any change; deal desk only those of products (canApplyChange).
  IF NOT (leader OR coalesce(tbl = 'products' AND 'deal_desk' = ANY (roles), false)) THEN
    RAISE EXCEPTION 'create_strategy_change: this role does not decide this strategy change' USING ERRCODE = '42501';
  END IF;
  IF s.status <> 'approved' OR s.detector NOT LIKE 'strategy\_%' OR s.strategy->>'action_type' IS DISTINCT FROM 'strategy_change' THEN
    RAISE EXCEPTION 'create_strategy_change: the suggestion is not an accepted strategy change' USING ERRCODE = '42501';
  END IF;

  -- A manual proposal only when the suggestion brings nothing to write; any other one is exactly what it proposes
  -- (matchesOrigin, D22).
  IF p_op = 'manual' THEN
    IF ch IS NOT NULL AND jsonb_typeof(ch) <> 'null' THEN
      RAISE EXCEPTION 'create_strategy_change: this suggestion brings a change to apply' USING ERRCODE = '42501';
    END IF;
  ELSIF NOT coalesce(
    p_op = ch->>'op' AND p_target_table = tbl AND tbl IN ('icp_profiles','segments','positioning','products') AND p_values = ch->'values'
    AND p_target_id::text IS NOT DISTINCT FROM (CASE WHEN p_op = 'update' THEN ch->>'id' END), false) THEN
    RAISE EXCEPTION 'create_strategy_change: the change is not the one the suggestion proposes' USING ERRCODE = '42501';
  ELSE
    -- The base is what the target holds now (baseOf): a gone record, or a new one, reads as empty.
    IF p_op = 'update' THEN
      EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE t.id = $1 AND t.org_id = $2', tbl)
        INTO current_row USING p_target_id, p_org_id;
    END IF;
    SELECT coalesce(jsonb_object_agg(k, coalesce(current_row->k, 'null'::jsonb)), '{}'::jsonb) INTO base_now
      FROM jsonb_object_keys(p_values) AS k;
    IF p_base IS DISTINCT FROM base_now THEN
      RAISE EXCEPTION 'create_strategy_change: the base is not the current value' USING ERRCODE = '40001';
    END IF;
  END IF;

  INSERT INTO public.strategy_changes (org_id, suggestion_id, element, op, target_table, target_id, "values", base, status, created_by)
  VALUES (
    p_org_id, p_suggestion_id, s.strategy->>'element', p_op,
    CASE WHEN p_op = 'manual' THEN NULL ELSE p_target_table END,
    CASE WHEN p_op = 'manual' THEN NULL ELSE p_target_id END,
    CASE WHEN p_op = 'manual' THEN '{}'::jsonb ELSE p_values END,
    base_now,
    'pending', actor)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid, jsonb, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid, jsonb, jsonb, uuid) TO authenticated, service_role;

-- decide_strategy_suggestion as in 0073 (same signature, same grants, still SECURITY INVOKER) plus the check on p_by: for
-- the browser roles it must be the session's person, and the log is signed with auth.uid(). Accepting a strategy change
-- takes the role that creates its proposal, or it would end accepted with nothing to confirm.
CREATE OR REPLACE FUNCTION public.decide_strategy_suggestion(p_suggestion_id uuid, p_org_id uuid, p_decision text, p_reason text, p_remind_at timestamptz, p_by uuid)
RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE st text; dec text; fp text; reason text := nullif(btrim(coalesce(p_reason, '')), ''); remind timestamptz; n int; actor uuid := p_by;
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    actor := auth.uid();
    IF actor IS NULL OR p_by IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'decide_strategy_suggestion: p_by must be the signed-in person' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF p_decision NOT IN ('accept','postpone','dismiss') THEN RAISE EXCEPTION 'decide_strategy_suggestion: unknown decision %', p_decision USING ERRCODE = '22023'; END IF;
  IF reason IS NOT NULL AND length(reason) > 500 THEN RAISE EXCEPTION 'decide_strategy_suggestion: reason over 500 characters' USING ERRCODE = '22001'; END IF;
  st := CASE p_decision WHEN 'accept' THEN 'approved' WHEN 'postpone' THEN 'snoozed' ELSE 'dismissed' END;
  dec := CASE p_decision WHEN 'accept' THEN 'accepted' WHEN 'postpone' THEN 'postponed' ELSE 'dismissed' END;
  IF p_decision = 'postpone' THEN remind := coalesce(p_remind_at, now() + interval '3 days'); END IF;
  IF p_decision = 'accept' AND EXISTS (
    SELECT 1 FROM public.suggestions s
     WHERE s.id = p_suggestion_id AND s.org_id = p_org_id AND s.status = 'pending'
       AND s.strategy->>'action_type' = 'strategy_change' AND s.strategy->>'element' IS DISTINCT FROM 'experiment'
       AND NOT EXISTS (
         SELECT 1 FROM public.org_members m
          WHERE m.org_id = p_org_id AND m.user_id = actor
            AND (m.role::text IN ('owner','sales_leader') OR (m.role::text = 'deal_desk' AND s.strategy->'change'->>'table' = 'products')))
  ) THEN
    RAISE EXCEPTION 'decide_strategy_suggestion: this role does not decide this strategy change' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('nokko.strategy_decision', 'on', true); -- transaction-local; read by suggestions_strategy_guard
  UPDATE public.suggestions SET status = st, snoozed_until = remind, updated_at = now()
    WHERE id = p_suggestion_id AND org_id = p_org_id AND status = 'pending' AND detector LIKE 'strategy\_%' AND strategy IS NOT NULL
    RETURNING strategy->>'fingerprint' INTO fp;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM set_config('nokko.strategy_decision', 'off', true); -- only that one UPDATE is exempt
  IF n = 0 THEN RETURN NULL; END IF;
  INSERT INTO public.strategy_decisions (org_id, suggestion_id, decision, reason, remind_at, evidence_fingerprint, decided_by)
    VALUES (p_org_id, p_suggestion_id, dec, reason, remind, fp, actor); -- any error here undoes the update above
  RETURN st;
END $$;
REVOKE ALL ON FUNCTION public.decide_strategy_suggestion(uuid, uuid, text, text, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_strategy_suggestion(uuid, uuid, text, text, timestamptz, uuid) TO authenticated, service_role;

-- ROLLBACK (manual, not part of the migration; loses no data): a NEW migration at the end of the journal with
-- GRANT INSERT ON public.strategy_changes TO authenticated; the "org insert", "org read" and "leaders update" policies of
-- 0070, DROP TRIGGER strategy_changes_guard ON public.strategy_changes and DROP FUNCTION public.strategy_changes_guard(), the
-- decide_strategy_suggestion block of 0073 and DROP FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid,
-- jsonb, jsonb, uuid) (only after publishing code that no longer calls it).
