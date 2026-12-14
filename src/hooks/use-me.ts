import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { errorText } from "@/lib/errors";
import { joinedNotices } from "@/lib/invite-notice";
import { validatedUser } from "@/lib/session";
import { isSessionEnding } from "@/lib/session-ending";
import { currencySymbol, formatMoney } from "@/lib/money";
import { demoMe, isDemoMode } from "@/lib/demo-mode";

export type Membership = {
  org_id: string;
  role: string;
  name: string;
  currency: string;
  website: string | null;
  archived: boolean;
};

type MemberRow = {
  org_id: string;
  role: string;
  created_at: string;
  organizations: {
    name: string;
    currency: string;
    website: string | null;
    archived_at: string | null;
  } | null;
};

/** The signed-in user, their companies and the current one. Shared by useMe and the route loaders. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  // Remounts (mobile drawer, every screen) reuse the cache; session changes invalidate it (__root).
  staleTime: 5 * 60_000,
  // `ctx` is absent when a test (or a caller) runs the function by hand.
  queryFn: async (ctx?: { client: QueryClient }) => {
    // Sign-out in progress: «no user» is the true answer, and no read leaves with the old token (NK-0169/F4).
    if (isSessionEnding()) return null;
    // Ronda 3B: local demo (dev server only): the fictitious «Demo GTM» company, no Supabase account.
    if (import.meta.env.DEV && isDemoMode()) return demoMe();
    // Per-token validated user shared with the route guard: no extra /auth/v1/user per navigation.
    const user = await validatedUser();
    if (!user) {
      // Signed out: null is a real answer. A local session that failed validation (blip, refusal) is not:
      // throw so it is never cached as fresh «no user» for the stale window (NK-0098).
      const { data } = await supabase.auth.getSession();
      if (data.session) throw new Error("No se pudo validar la sesión. Vuelve a intentarlo.");
      return null;
    }
    // Signed out (or switched) while we were validating: never query with the old user's id, and never
    // cache «no user» for the stale window: reject, and the session event that caused it refetches (NK-0115).
    const stillSame = async () =>
      (await supabase.auth.getSession()).data.session?.user.id === user.id;
    const changed = () =>
      new Error("La sesión ha cambiado mientras se cargaba. Vuelve a intentarlo.");
    if (!(await stillSame())) throw changed();
    if (isSessionEnding()) return null;
    // Joins any company that invited this email before loading memberships.
    // Its answer is read (CA8): an error is said out loud, and a count above zero is announced below.
    const { data: joined, error: inviteError } = await supabase.rpc("accept_invites");
    if (inviteError) toast.error(errorText(inviteError), { id: "accept-invites-error" });
    if (!(await stillSame())) throw changed();
    if (isSessionEnding()) return null;
    const [{ data: profile, error: profileError }, { data: members, error: membersError }] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("org_members")
          .select("org_id, role, created_at, organizations(name, currency, website, archived_at)")
          .eq("user_id", user.id),
      ]);
    // A read that failed is not «no companies»: it rejects, so the shell shows it and never offers to create one.
    if (membersError) throw membersError;
    const all: Membership[] = (members ?? []).map((m: MemberRow) => ({
      org_id: m.org_id,
      role: m.role,
      name: m.organizations?.name ?? "",
      currency: m.organizations?.currency ?? "EUR",
      website: m.organizations?.website ?? null,
      archived: !!m.organizations?.archived_at,
    }));
    const archived = all.filter((m) => m.archived);
    const memberships = all.filter((m) => !m.archived);
    // `profiles` alone failing does not block the app (specs/tanda-detalles-fede CA1) while the current company is
    // still known: from the database, or because there is only one. With several and no answer, it is an error.
    let currentOrgId = profile?.current_org_id ?? null;
    if (profileError) {
      console.error("profile read failed", safeErrorLog(profileError));
      const { data, error } = await supabase.rpc("current_org");
      // An empty answer says no more than a failed one: with several companies, neither names the current one.
      currentOrgId = (!error && data) || null;
      if (!currentOrgId) {
        if (memberships.length > 1) throw profileError;
        currentOrgId = memberships[0]?.org_id ?? null;
      }
    }
    const goTo = async (orgId: string) => {
      const { error } = await supabase
        .from("profiles")
        .update({ current_org_id: orgId })
        .eq("id", user.id);
      if (error) return void toast.error(errorText(error));
      await ctx?.client.cancelQueries();
      await ctx?.client.resetQueries();
    };
    for (const n of joinedNotices(
      all.map((m, i) => ({
        org_id: m.org_id,
        role: m.role,
        name: m.name,
        created_at: (members as MemberRow[])[i]!.created_at,
      })),
      joined,
    ))
      toast.success(
        n.text,
        n.orgId === currentOrgId
          ? undefined
          : { action: { label: `Ir a ${n.name}`, onClick: () => void goTo(n.orgId) } },
      );
    const current = memberships.find((m) => m.org_id === currentOrgId) ?? null;
    return {
      user,
      profile,
      memberships,
      archived,
      currentOrg: current,
      roles: current ? [current.role] : [],
    };
  },
});

export function useMe() {
  return useQuery(meQuery);
}

/** Currency of the current company plus formatters bound to it. */
export function useCurrency() {
  const { data: me } = useMe();
  const currency = me?.currentOrg?.currency ?? "EUR";
  return {
    currency,
    symbol: currencySymbol(currency),
    money: (n: number, compact = false) => formatMoney(n, currency, compact),
  };
}
