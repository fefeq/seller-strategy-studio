-- O-001 / ADR-001: what a suggestion executes (`action`, `strategy`) is written only by the server (service_role).
-- A server function with the person's session sends the same JWT as the browser, so the rule is column grants on the
-- `authenticated` role. The insert policy of suggestions is also tightened (D5): a member inserts for themselves or for
-- nobody, never as urgent, and only as the detectors the app inserts with a person's session. The other policies and the
-- guard of 0073 do not change; no row is touched. Re-runnable (revoking on the table also revokes the column grants).
-- Verified on PGlite: src/lib/suggestions-action-grants.pg.test.ts.
-- ORDER: publish the code BEFORE applying this, or «Actualizar sugerencias», the weekly report, the plays plan, the AI
-- strategic review and the experiment decision fail with «permission denied». The code works with or without it.
REVOKE ALL ON public.suggestions FROM anon, authenticated;
GRANT SELECT ON public.suggestions TO authenticated;
GRANT INSERT (org_id, user_id, detector, dedupe_key, priority, title, body, link) ON public.suggestions TO authenticated;
GRANT UPDATE (status, snoozed_until, user_id, updated_at) ON public.suggestions TO authenticated;
REVOKE ALL ON public.agent_pending_actions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.agent_pending_actions TO authenticated;
GRANT UPDATE (status, result, decided_at) ON public.agent_pending_actions TO authenticated;

-- D5. setup_question: src/components/setup/ai-fill.tsx. account_cooling: src/lib/autopilot-ai.server.ts. A new insert with
-- a person's session under another detector goes through trustedSuggestionsDb() instead of widening this list.
DROP POLICY IF EXISTS "org insert" ON public.suggestions;
CREATE POLICY "org insert" ON public.suggestions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_org_member(org_id)
    AND (user_id IS NULL OR user_id = auth.uid())
    AND priority >= 2
    AND detector IN ('setup_question', 'account_cooling')
  );

-- ROLLBACK (manual, not part of the migration): a NEW migration at the end of the journal that grants back EXACTLY the
-- privileges photographed before applying this one. What the repo grants (0007) is:
-- GRANT SELECT, INSERT, UPDATE ON public.suggestions TO authenticated;
-- GRANT SELECT, INSERT, UPDATE ON public.agent_pending_actions TO authenticated;
-- And the insert policy as it was (0007):
-- DROP POLICY IF EXISTS "org insert" ON public.suggestions;
-- CREATE POLICY "org insert" ON public.suggestions FOR INSERT TO authenticated WITH CHECK (public.is_org_member(org_id));
