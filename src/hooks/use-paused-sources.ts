// specs/avisos-cupo S2, S4, S7: the connections paused by the daily limit, for Inicio and Leads. The key starts with
// «lead-sources», so reactivating in any screen refreshes all of them.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { LEAD_SOURCE_COLUMNS } from "@/lib/intake-pause";

export function usePausedSources(enabled: boolean) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  return useQuery({
    queryKey: ["lead-sources", "paused", orgId],
    enabled: enabled && !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lead_sources")
        .select(LEAD_SOURCE_COLUMNS)
        .eq("active", false)
        .not("paused_reason", "is", null)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}
