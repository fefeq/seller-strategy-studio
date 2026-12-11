// The queue as the browser sees it (specs/cola-unica): one query shared by Sugerencias, Inicio, the menu and the
// briefing, so every screen says the same number (D8). It only reads, with the person's RLS.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { loadDecisionQueue } from "@/lib/decision-queue-data";
import { assertSessionOpen, retryWhileOpen } from "@/lib/session-ending";

/** Under «suggestions», so whatever already refreshes suggestions refreshes the queue too. */
export const QUEUE_KEY = ["suggestions", "decision-queue"] as const;
/** S9: with no realtime, the open queue asks again on focus and every 30 s. */
export const QUEUE_REFRESH_MS = 30_000;

export function useDecisionQueue({ live = false }: { live?: boolean } = {}) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const roles = me?.roles ?? [];
  return useQuery({
    queryKey: [...QUEUE_KEY, orgId, userId, roles.join(",")],
    enabled: !!orgId && !!userId,
    retry: retryWhileOpen(1),
    refetchOnWindowFocus: "always",
    refetchInterval: live ? QUEUE_REFRESH_MS : false,
    queryFn: () => {
      assertSessionOpen(); // NK-0169
      return loadDecisionQueue(supabase, { orgId: orgId!, userId: userId!, roles });
    },
  });
}
