-- specs/bucle-visible D18 (O1 of Oli): a strategy proposal that carries a change («action_type» strategy_change, not an
-- experiment, with an object in strategy->'change') is read, updated and decided only by who may accept it: Owner or Sales
-- Leader, or Deal Desk when the change is on products. Same rule as canAcceptStrategy / canViewStrategy in the app and as
-- the "org read" policy of strategy_changes (0122). Additive: two RESTRICTIVE policies (0087 is the mould) and
-- decide_strategy_suggestion as in 0122 plus the role check for the three decisions on such a row. Suggestions without a
-- change, experiments and every other kind do not change (coalesce: a NULL never hides a row); no row is touched.
-- Re-runnable.
-- decide_strategy_suggestion stays SECURITY INVOKER with the same grants: with the session, RLS already hides the row (the
-- update finds nothing); the explicit check is for the privileged client (Telegram), which names the person in p_by.
-- Verified on PGlite: src/lib/strategy-proposals-visibility.pg.test.ts.

DROP POLICY IF EXISTS "strategy proposals read" ON public.suggestions;
CREATE POLICY "strategy proposals read" ON public.suggestions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT coalesce(strategy->>'action_type' = 'strategy_change' AND strategy->>'element' IS DISTINCT FROM 'experiment'
              AND jsonb_typeof(strategy->'change') = 'object', false)
    OR public.has_org_role(org_id,'owner') OR public.has_org_role(org_id,'sales_leader')
    OR (public.has_org_role(org_id,'deal_desk') AND strategy->'change'->>'table' = 'products'));

DROP POLICY IF EXISTS "strategy proposals update" ON public.suggestions;
CREATE POLICY "strategy proposals update" ON public.suggestions AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT coalesce(strategy->>'action_type' = 'strategy_change' AND strategy->>'element' IS DISTINCT FROM 'experiment'
              AND jsonb_typeof(strategy->'change') = 'object', false)
    OR public.has_org_role(org_id,'owner') OR public.has_org_role(org_id,'sales_leader')
    OR (public.has_org_role(org_id,'deal_desk') AND strategy->'change'->>'table' = 'products'))
  WITH CHECK (NOT coalesce(strategy->>'action_type' = 'strategy_change' AND strategy->>'element' IS DISTINCT FROM 'experiment'
              AND jsonb_typeof(strategy->'change') = 'object', false)
    OR public.has_org_role(org_id,'owner') OR public.has_org_role(org_id,'sales_leader')
    OR (public.has_org_role(org_id,'deal_desk') AND strategy->'change'->>'table' = 'products'));

-- As in 0122 (same signature, SECURITY INVOKER, same grants). The role check now covers postpone and dismiss too when the
-- row carries a change; accepting keeps the rule of 0122 for every strategy change.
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
  IF EXISTS (
    SELECT 1 FROM public.suggestions s
     WHERE s.id = p_suggestion_id AND s.org_id = p_org_id AND s.status = 'pending'
       AND s.strategy->>'action_type' = 'strategy_change' AND s.strategy->>'element' IS DISTINCT FROM 'experiment'
       AND (p_decision = 'accept' OR jsonb_typeof(s.strategy->'change') = 'object')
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
-- DROP POLICY "strategy proposals read" ON public.suggestions; DROP POLICY "strategy proposals update" ON public.suggestions;
-- and the decide_strategy_suggestion block of 0122.
