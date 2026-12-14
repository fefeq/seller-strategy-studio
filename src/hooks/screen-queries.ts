import { assertSessionOpen, retryWhileOpen } from "@/lib/session-ending";
// Main queries of Inicio, Cuentas and Pipeline as queryOptions, so each route loader can prepare the data
// before the screen opens (no empty first paint) and the component reads the same cache entry.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAll } from "@/lib/fetch-all";
import { meQuery } from "@/hooks/use-me";
import { leadsQuery } from "@/hooks/use-leads";
import { READ_CAP } from "@/lib/home-cards";

export const homeQuery = queryOptions({
  queryKey: ["home"],
  retry: retryWhileOpen(3),
  queryFn: async () => {
    assertSessionOpen(); // NK-0169
    const [deals, meetings, people, accounts] = await Promise.all([
      // ui-amigable capa 3: + the columns staleDeals() needs for «Tus deals sin actividad» (plan técnico).
      supabase
        .from("deals")
        .select(
          "id,name,stage,amount,probability,health,close_date,owner_id,segment_id,closed_at,created_at,updated_at",
        )
        // D15 (R2): read up to the cap, like accounts; a list that reaches it may be cut and Inicio gives no number.
        .limit(READ_CAP),
      supabase
        .from("meetings")
        .select("id,title,scheduled_at,account_id,created_by,deal_id")
        .gte("scheduled_at", new Date(Date.now() - 864e5).toISOString())
        .order("scheduled_at")
        .limit(6),
      supabase.from("people").select("id,tier,crm_stage"),
      supabase
        .from("accounts")
        .select("id,name,health,industry,size,country,owner_id")
        .limit(READ_CAP),
    ]);
    // ui-amigable capa 3: a failed read is an error, never an empty list (the cards would say «al día» or «empresa
    // nueva» from nothing). The screen keeps the field and «Hoy»; the query retries.
    const failed = [deals, meetings, people, accounts].find((r) => r.error)?.error;
    if (failed) throw failed;
    return {
      deals: deals.data ?? [],
      meetings: meetings.data ?? [],
      people: people.data ?? [],
      accounts: accounts.data ?? [],
    };
  },
});

export const accountsQuery = queryOptions({
  queryKey: ["accounts"],
  // { rows, truncated }: a list cut at the ceiling must say so (specs/ui-amigable D17 R1).
  queryFn: () =>
    fetchAll((a, b) =>
      supabase
        .from("accounts")
        .select(
          "*, deals(amount,stage,updated_at), stakeholders(id), account_touches(occurred_at), meetings(scheduled_at), calls(occurred_at)",
        )
        .order("name")
        .order("id")
        .range(a, b),
    ),
});

export const accountsScoreContextQuery = queryOptions({
  queryKey: ["accounts-score-context"],
  queryFn: async () => {
    const [icp, seg] = await Promise.all([
      supabase
        .from("icp_profiles")
        .select(
          "id,segment_id,industries,company_size,geography,anti_icp,min_employees,max_employees,search_keywords",
        ),
      supabase.from("segments").select("id,name"),
    ]);
    return { icps: icp.data ?? [], segNames: new Map((seg.data ?? []).map((s) => [s.id, s.name])) };
  },
});

export const dealsQuery = queryOptions({
  queryKey: ["deals"],
  queryFn: async () =>
    (
      await fetchAll((a, b) =>
        supabase
          .from("deals")
          .select("*, accounts(name,domain)")
          .order("created_at")
          .order("id")
          .range(a, b),
      )
    ).rows,
});

/**
 * Loader helper: fills the cache before the screen opens. A failure here never blocks navigation;
 * the screen's own query retries and shows its usual state.
 */
export async function settle(...loads: Promise<unknown>[]) {
  await Promise.all(loads.map((p) => p.catch(() => undefined)));
}

/** Leads need the current company first. */
export async function prepareLeads(qc: QueryClient) {
  const me = await qc.ensureQueryData(meQuery).catch(() => null);
  const orgId = me?.currentOrg?.org_id;
  if (orgId) await settle(qc.ensureQueryData(leadsQuery(orgId)));
}
