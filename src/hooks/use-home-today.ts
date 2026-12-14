// The reads of «Hoy» that the cards of Inicio share (specs/ui-amigable capa 3): same query keys, one request each.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";

/** The person's open tasks (also «Tareas de hoy» and «Tu próxima tarea» of the cards). */
export function useTodayTasks() {
  const { data: me } = useMe();
  const userId = me?.user.id;
  return useQuery({
    queryKey: ["today-inbox", userId],
    enabled: !!userId,
    queryFn: async () =>
      (
        await supabase
          .from("tasks")
          .select("id,title,due_date,created_at,account_id")
          .eq("done", false)
          .eq("owner_id", userId!)
          .limit(50)
      ).data ?? [],
  });
}

/** New replies of the last 7 days; null when no mailbox is linked (then there is no row and no card at all). */
export function useHomeReplies() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  return useQuery({
    queryKey: ["home-replies", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<number | null> => {
      const { data: link } = await supabase
        .from("mailbox_links")
        .select("status")
        .eq("org_id", orgId!)
        .maybeSingle();
      if (!link || link.status === "disconnected") return null;
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const { count } = await supabase
        .from("inbox_replies")
        .select("id", { count: "exact", head: true })
        .gte("received_at", since);
      return count ?? 0;
    },
  });
}
