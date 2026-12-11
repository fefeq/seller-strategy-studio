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

class NothingRead extends Error {}

export function useDecisionQueue({ live = false }: { live?: boolean } = {}) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const roles = me?.roles ?? [];
  return useQuery({
    queryKey: [...QUEUE_KEY, orgId, userId, roles.join(",")],
    enabled: !!orgId && !!userId,
    // Each source already answered with its error: asking again at once only delays saying so.
    retry: (count, error) => !(error instanceof NothingRead) && retryWhileOpen(1)(count, error),
    refetchOnWindowFocus: "always",
    refetchInterval: live ? QUEUE_REFRESH_MS : false,
    queryFn: async () => {
      assertSessionOpen(); // NK-0169
      const queue = await loadDecisionQueue(supabase, { orgId: orgId!, userId: userId!, roles });
      // Nothing could be read: that is a failed refresh, so what was already on screen stays.
      if (queue.asked.length && queue.failed.length >= queue.asked.length)
        throw new NothingRead("No pude leer lo que espera tu decisión. Vuelve a intentarlo.");
      return queue;
    },
  });
}
