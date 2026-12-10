-- Platform legal flags: signed-in members and anon keep no table privilege at all (Supabase grants them every privilege on
-- new tables by default; RLS already blocked writes, but TRUNCATE is not covered by RLS). Members still read the four
-- columns the app needs. Writes only through set_platform_legal_flag; the server reads with the service role. Re-runnable.
REVOKE ALL ON public.platform_legal_flags FROM authenticated, anon;
GRANT SELECT (key, paused, reason, updated_at) ON public.platform_legal_flags TO authenticated;
