-- specs/cola-unica D26 (findings O-012, O-013 and the rest of O-014): who may create and read a pending strategy change.
-- Verified on PGlite: src/lib/strategy-changes-permissions.pg.test.ts. No table, column or row changes. Re-runnable.
--   * `authenticated` no longer inserts into strategy_changes: a row is born only through create_strategy_change, always
--     pending, and only when it says what its accepted suggestion says (0118: only the server writes `strategy`).
--   * Only who decides a change reads it: owner and sales_leader all of them, deal desk those of products (D19). The same
--     rule as the "leaders update" policy of 0070, which does not change.
--   * decide_strategy_suggestion (same signature) no longer believes p_by from a signed-in person.
-- ORDER: apply this and publish the code back to back. The published code inserts directly and the new code calls the
-- function, so in between, accepting a strategy change leaves it accepted without its proposal.

REVOKE INSERT ON public.strategy_changes FROM anon, authenticated;
DROP POLICY IF EXISTS "org insert" ON public.strategy_changes;

DROP POLICY IF EXISTS "org read" ON public.strategy_changes;
CREATE POLICY "org read" ON public.strategy_changes FOR SELECT TO authenticated
  USING (org_id = public.current_org() AND (public.has_org_role(org_id, 'owner') OR public.has_org_role(org_id, 'sales_leader') OR (target_table = 'products' AND public.has_org_role(org_id, 'deal_desk'))));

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
  new_id uuid;
BEGIN
  IF actor IS NULL AND current_setting('role', true) = 'service_role' THEN actor := p_by; END IF;
  IF actor IS NULL OR (p_by IS NOT NULL AND p_by <> actor) THEN
    RAISE EXCEPTION 'create_strategy_change: p_by must be the signed-in person' USING ERRCODE = '42501';
  END IF;

  SELECT array_agg(m.role::text) INTO roles FROM public.org_members m WHERE m.org_id = p_org_id AND m.user_id = actor;
  leader := coalesce(roles && ARRAY['owner','sales_leader'], false);
  -- Leaders decide any change; deal desk only those of products (canApplyChange).
  IF NOT (leader OR coalesce(p_target_table = 'products' AND 'deal_desk' = ANY (roles), false)) THEN
    RAISE EXCEPTION 'create_strategy_change: this role does not decide this strategy change' USING ERRCODE = '42501';
  END IF;

  SELECT g.status, g.user_id, g.detector, g.strategy INTO s
    FROM public.suggestions g WHERE g.id = p_suggestion_id AND g.org_id = p_org_id;
  -- Members see their own and unassigned suggestions, leaders all of them (0013).
  IF NOT FOUND OR NOT (leader OR s.user_id IS NULL OR s.user_id = actor) THEN
    RAISE EXCEPTION 'create_strategy_change: suggestion not found' USING ERRCODE = '42501';
  END IF;
  IF s.status <> 'approved' OR s.detector NOT LIKE 'strategy\_%' OR s.strategy->>'action_type' IS DISTINCT FROM 'strategy_change' THEN
    RAISE EXCEPTION 'create_strategy_change: the suggestion is not an accepted strategy change' USING ERRCODE = '42501';
  END IF;

  -- A manual proposal writes nothing. Any other one is exactly what the suggestion proposes (matchesOrigin, D22).
  ch := s.strategy->'change';
  IF p_op IS DISTINCT FROM 'manual' AND NOT coalesce(
    p_op = ch->>'op' AND p_target_table = ch->>'table' AND p_values = ch->'values'
    AND p_target_id::text IS NOT DISTINCT FROM (CASE WHEN p_op = 'update' THEN ch->>'id' END), false) THEN
    RAISE EXCEPTION 'create_strategy_change: the change is not the one the suggestion proposes' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.strategy_changes (org_id, suggestion_id, element, op, target_table, target_id, "values", base, status, created_by)
  VALUES (
    p_org_id, p_suggestion_id, s.strategy->>'element', p_op,
    CASE WHEN p_op = 'manual' THEN NULL ELSE p_target_table END,
    CASE WHEN p_op = 'manual' THEN NULL ELSE p_target_id END,
    CASE WHEN p_op = 'manual' THEN '{}'::jsonb ELSE p_values END,
    CASE WHEN p_op = 'manual' THEN '{}'::jsonb ELSE coalesce(p_base, '{}'::jsonb) END,
    'pending', actor)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid, jsonb, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid, jsonb, jsonb, uuid) TO authenticated, service_role;

-- decide_strategy_suggestion as in 0073 (same signature, same grants, still SECURITY INVOKER) plus the check on p_by: for
-- the browser roles it must be the session's person, and the log is signed with auth.uid().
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
-- GRANT INSERT ON public.strategy_changes TO authenticated; the "org insert" and "org read" policies of 0070, the
-- decide_strategy_suggestion block of 0073 and DROP FUNCTION public.create_strategy_change(uuid, uuid, text, text, uuid,
-- jsonb, jsonb, uuid) (only after publishing code that no longer calls it).
