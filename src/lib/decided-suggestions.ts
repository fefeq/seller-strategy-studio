// specs/sugerencias-contexto CA2, D4: what was already decided, read with the person's session (RLS). Only what is
// recorded is shown: strategic decisions have who, when and why (strategy_decisions); operational ones only the state
// and the date, and «sin dato» when that date is no longer the decision's. It only reads.
import type { QueueItem, SuggestionRow } from "@/lib/decision-queue";
import { fetchAll } from "@/lib/fetch-all";
import type { Db } from "@/lib/org-data";
import { canViewStrategy, parseStrategy } from "@/lib/strategy-suggestions";

export type DecidedState = "Aprobada" | "Hecha" | "Aplicada" | "Descartada" | "Más tarde";
export type Decided = {
  id: string;
  item: QueueItem;
  state: DecidedState;
  strategic: boolean;
  decidedAt: string | null;
  decidedBy: string | null;
  reason: string | null;
};
export type DecidedList = { rows: Decided[]; hiddenStrategy: boolean };

const SNOOZE_MS = 3 * 86_400_000;
const chunks = <T>(xs: T[], n = 200) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n));

type Row = SuggestionRow & {
  status: string;
  updated_at: string;
  snoozed_until: string | null;
};

/** «Más tarde» writes both dates at once, three days apart: any other distance means the row was touched after. */
function operationalDate(r: Row): string | null {
  if (r.status !== "snoozed") return r.updated_at || null;
  const gap = Date.parse(r.snoozed_until ?? "") - Date.parse(r.updated_at);
  return Math.abs(gap - SNOOZE_MS) < 60_000 ? r.updated_at : null;
}

export async function loadDecided(
  db: Db,
  scope: { orgId: string; userId: string; roles: string[] },
): Promise<DecidedList> {
  const { orgId, userId, roles } = scope;
  const all = (
    await fetchAll((a, b) =>
      db
        .from("suggestions")
        .select(
          "id,title,body,priority,link,action,created_at,detector,dedupe_key,strategy,user_id,status,updated_at,snoozed_until",
        )
        .eq("org_id", orgId)
        // «resolved» is closed by the engine: nobody decided it.
        .in("status", ["approved", "dismissed", "snoozed"])
        .or(`user_id.is.null,user_id.eq.${userId}`)
        .order("id")
        .range(a, b),
    )
  ).rows as Row[];
  const visible = all.filter((r) => canViewStrategy(r, roles));

  const ids = visible.filter((r) => parseStrategy(r.strategy)).map((r) => r.id);
  const last = new Map<string, { decided_by: string; decided_at: string; reason: string | null }>();
  const applied = new Set<string>();
  for (const part of chunks(ids)) {
    const [decisions, changes] = await Promise.all([
      db
        .from("strategy_decisions")
        .select("suggestion_id,decided_by,decided_at,reason")
        .eq("org_id", orgId)
        .in("suggestion_id", part),
      db
        .from("strategy_changes")
        .select("suggestion_id")
        .eq("org_id", orgId)
        .eq("status", "applied")
        .in("suggestion_id", part),
    ]);
    if (decisions.error) throw decisions.error;
    if (changes.error) throw changes.error;
    for (const d of decisions.data ?? []) {
      const seen = last.get(d.suggestion_id);
      if (!seen || seen.decided_at < d.decided_at) last.set(d.suggestion_id, d);
    }
    for (const c of changes.data ?? []) applied.add(c.suggestion_id);
  }

  const names = new Map<string, string>();
  for (const part of chunks([...new Set([...last.values()].map((d) => d.decided_by))])) {
    // A name that cannot be read only makes the row say less.
    const { data } = await db.from("profiles").select("id,full_name").in("id", part);
    for (const p of data ?? []) if (p.full_name) names.set(p.id, p.full_name);
  }

  const rows = visible.map((r): Decided & { sort: string } => {
    const strategic = !!parseStrategy(r.strategy);
    const d = last.get(r.id);
    const state: DecidedState =
      r.status === "dismissed"
        ? "Descartada"
        : r.status === "snoozed"
          ? "Más tarde"
          : !strategic
            ? // The engine also closes these when the thing got done: nobody is said to have approved them.
              "Hecha"
            : applied.has(r.id)
              ? "Aplicada"
              : "Aprobada";
    const decidedAt = strategic ? (d?.decided_at ?? null) : operationalDate(r);
    return {
      id: r.id,
      item: {
        kind: "suggestion",
        key: `s:${r.id}`,
        id: r.id,
        priority: r.priority === 1 ? 1 : r.priority === 3 ? 3 : 2,
        title: r.title,
        origin: "Sugerencia",
        createdAt: r.created_at,
        spend: { text: "No gasta", spends: false },
        row: r,
      },
      state,
      strategic,
      decidedAt,
      decidedBy: d ? (names.get(d.decided_by) ?? null) : null,
      reason: d?.reason?.trim() || null,
      sort: decidedAt ?? r.updated_at,
    };
  });
  return {
    rows: rows
      .sort((a, b) => b.sort.localeCompare(a.sort) || a.id.localeCompare(b.id))
      .map(({ sort: _sort, ...r }) => r),
    hiddenStrategy: visible.length < all.length,
  };
}
