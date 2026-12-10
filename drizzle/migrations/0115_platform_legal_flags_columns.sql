-- Platform legal flags: signed-in members still read the key, the pause, its reason and its date (needed to show
-- «En pausa»), but no longer updated_by, the id of the superadmin who changed it. Writes stay only through
-- set_platform_legal_flag (security definer); the server reads with the service role. Re-runnable.
REVOKE SELECT ON public.platform_legal_flags FROM authenticated, anon;
GRANT SELECT (key, paused, reason, updated_at) ON public.platform_legal_flags TO authenticated;
