-- O-001 / ADR-001: what a suggestion executes (`action`, `strategy`) is written only by the server (service_role).
-- A server function with the person's session sends the same JWT as the browser, so the rule is column grants on the
-- `authenticated` role. RLS, the guard of 0073 and the policies of 0087 do not change; no row is touched. Re-runnable
-- (revoking on the table also revokes the column grants). Verified on PGlite: src/lib/suggestions-action-grants.pg.test.ts.
-- ORDER: publish the code BEFORE applying this, or «Actualizar sugerencias», the weekly report, the plays plan, the AI
-- strategic review and the experiment decision fail with «permission denied». The code works with or without it.
REVOKE ALL ON public.suggestions FROM anon, authenticated;
GRANT SELECT ON public.suggestions TO authenticated;
GRANT INSERT (org_id, user_id, detector, dedupe_key, priority, title, body, link) ON public.suggestions TO authenticated;
GRANT UPDATE (status, snoozed_until, user_id, updated_at) ON public.suggestions TO authenticated;
REVOKE ALL ON public.agent_pending_actions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.agent_pending_actions TO authenticated;
GRANT UPDATE (status, result, decided_at) ON public.agent_pending_actions TO authenticated;

-- ROLLBACK (manual, not part of the migration): a NEW migration at the end of the journal that grants back EXACTLY the
-- privileges photographed before applying this one. What the repo grants (0007) is:
-- GRANT SELECT, INSERT, UPDATE ON public.suggestions TO authenticated;
-- GRANT SELECT, INSERT, UPDATE ON public.agent_pending_actions TO authenticated;
