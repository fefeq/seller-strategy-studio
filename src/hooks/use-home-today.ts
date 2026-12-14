// The reads of «Hoy» that the cards of Inicio share (specs/ui-amigable capa 3): same query keys, one request each.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import type { HomeMeeting } from "@/lib/home-cards";
import { OPEN_LEAD_STAGES } from "@/lib/lead-funnel";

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

const MEETING_COLS = "id,title,scheduled_at,account_id,deal_id,created_by";

/**
 * The person's next meeting (specs/ui-amigable D15, R3): created by them or on a deal they own, each read filtered in
 * the database, so other people's meetings never crowd theirs out of a short list. null = none ahead.
 */
export function useNextMeeting(enabled: boolean) {
  const { data: me } = useMe();
  const userId = me?.user.id;
  const orgId = me?.currentOrg?.org_id;
  return useQuery({
    queryKey: ["home-next-meeting", orgId, userId],
    enabled: enabled && !!userId && !!orgId,
    queryFn: async (): Promise<HomeMeeting | null> => {
      const from = new Date().toISOString();
      const [byMe, onMyDeal] = await Promise.all([
        supabase
          .from("meetings")
          .select(MEETING_COLS)
          .eq("created_by", userId!)
          .gte("scheduled_at", from)
          .order("scheduled_at")
          .limit(1),
        supabase
          .from("meetings")
          .select(`${MEETING_COLS},deals!inner(owner_id)`)
          .eq("deals.owner_id", userId!)
          .gte("scheduled_at", from)
          .order("scheduled_at")
          .limit(1),
      ]);
      if (byMe.error) throw byMe.error;
      if (onMyDeal.error) throw onMyDeal.error;
      const found = [...(byMe.data ?? []), ...(onMyDeal.data ?? [])].map((m): HomeMeeting => ({
        id: m.id,
        title: m.title,
        scheduled_at: m.scheduled_at,
        account_id: m.account_id,
        deal_id: m.deal_id,
        created_by: m.created_by,
      }));
      found.sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
      return found[0] ?? null;
    },
  });
}

/**
 * How many of the SDR's own open leads have no qualification yet (D15, R4/R5): a head count, never the leads list.
 * Leads without an owner are not «tuyos».
 */
export function useLeadsToQualify(enabled: boolean) {
  const { data: me } = useMe();
  const userId = me?.user.id;
  const orgId = me?.currentOrg?.org_id;
  return useQuery({
    queryKey: ["home-leads-to-qualify", orgId, userId],
    enabled: enabled && !!userId && !!orgId,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", userId!)
        .in("stage", [...OPEN_LEAD_STAGES])
        .is("qualification", null);
      if (error) throw error;
      return count ?? 0;
    },
  });
}
