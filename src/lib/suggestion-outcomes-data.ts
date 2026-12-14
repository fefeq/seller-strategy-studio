// specs/sugerencia-resultado (F-024): reads and writes of suggestion_outcomes with the person's browser client (RLS of
// 0130). Writes: record_suggestion_outcome only (S10), and the one-time local migration with one INSERT … ON CONFLICT
// (suggestion_id) DO NOTHING per entry (O11). Nothing here deletes: undo is outcome NULL (D2).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, TablesInsert } from "@/integrations/supabase/types";
import type { Outcome } from "@/lib/daily-queue";
import { errorText } from "@/lib/errors";
import {
  OUTCOME_WINDOW_DAYS,
  isAccepted,
  toOutcome,
  type CheckSuggestion,
  type LocalEntry,
  type MigrationResult,
  type OutcomeRow,
} from "@/lib/suggestion-outcomes";

type Db = SupabaseClient<Database>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHUNK = 100;
const chunks = <T>(xs: T[]) =>
  Array.from({ length: Math.ceil(xs.length / CHUNK) }, (_, i) =>
    xs.slice(i * CHUNK, i * CHUNK + CHUNK),
  );

export const OUTCOME_COLUMNS = "suggestion_id,outcome,draft_edited,recorded_by,recorded_at";

/** E6: the text when the suggestion went back to pending while the block was open. */
export const REOPENED_TEXT =
  "Esta sugerencia volvió a estar pendiente: decídela de nuevo para marcar su resultado.";

type RecordArgs = Database["public"]["Functions"]["record_suggestion_outcome"]["Args"];

/**
 * Marks (or, with null, undoes) the outcome of one suggestion. The last one who marks wins (D6). `edited` true says
 * this device holds an edited draft; otherwise NULL, which keeps what is stored (D12: never back to false).
 */
export async function recordOutcome(
  db: Db,
  suggestionId: string,
  outcome: Outcome | null,
  edited: boolean,
): Promise<OutcomeRow> {
  // Narrow cast: the generated Args type has no nulls, but 0130 reads NULL outcome as undo and NULL edited as «keep».
  const args = {
    p_suggestion: suggestionId,
    p_outcome: outcome,
    p_edited: edited ? true : null,
  } as unknown as RecordArgs;
  const { data, error } = await db.rpc("record_suggestion_outcome", args);
  if (error) throw error;
  return data as OutcomeRow;
}

/** What to tell the person when a mark failed: «volvió a estar pendiente» when that is why (E6), else errorText. */
export async function outcomeErrorText(db: Db, suggestionId: string, e: unknown) {
  try {
    const { data } = await db
      .from("suggestions")
      .select("status")
      .eq("id", suggestionId)
      .maybeSingle();
    if (data && !isAccepted(data.status)) return REOPENED_TEXT;
  } catch {
    /* the read failed too: say what the write said */
  }
  return errorText(e);
}

/** The row stored now (null = none), to check that an old «Deshacer» still applies (T15, review C4). */
export async function currentOutcomeRow(db: Db, suggestionId: string): Promise<OutcomeRow | null> {
  const { data, error } = await db
    .from("suggestion_outcomes")
    .select(OUTCOME_COLUMNS)
    .eq("suggestion_id", suggestionId)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

/** An old «Deshacer» applies only to the very mark it made: same outcome, same author, same time (review C4). */
export const sameMark = (a: OutcomeRow | null, b: OutcomeRow | null) =>
  !!a &&
  !!b &&
  toOutcome(a.outcome) === toOutcome(b.outcome) &&
  a.recorded_by === b.recorded_by &&
  Date.parse(a.recorded_at) === Date.parse(b.recorded_at);

/** Outcomes of the given suggestions (the RLS decides which ones this person reads). */
export async function loadOutcomes(db: Db, ids: string[]): Promise<OutcomeRow[]> {
  const out: OutcomeRow[] = [];
  for (const part of chunks(ids.filter((id) => UUID.test(id)))) {
    const { data, error } = await db
      .from("suggestion_outcomes")
      .select(OUTCOME_COLUMNS)
      .in("suggestion_id", part);
    if (error) throw error;
    out.push(...(data ?? []));
  }
  return out;
}

/** Full names of the people who marked something (profiles are readable inside the company). */
export async function loadNames(db: Db, ids: string[]): Promise<Record<string, string>> {
  const want = [...new Set(ids.filter((id) => UUID.test(id)))];
  if (!want.length) return {};
  const { data, error } = await db.from("profiles").select("id,full_name").in("id", want);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.full_name || "Sin nombre"]));
}

/**
 * «¿Cómo salió?» (D9): approved suggestions of the company in the window, mine or unassigned, with their outcomes and
 * the names of who marked them. checkList (pure) orders and trims.
 */
export async function loadCheckList(db: Db, orgId: string, userId: string, now = new Date()) {
  const since = new Date(now.getTime() - OUTCOME_WINDOW_DAYS * 86_400_000).toISOString();
  const { data, error } = await db
    .from("suggestions")
    .select("id,title,status,user_id,link,strategy,detector,dedupe_key,created_at,updated_at")
    .eq("org_id", orgId)
    .eq("status", "approved")
    .gte("updated_at", since)
    .or(`user_id.eq.${userId},user_id.is.null`)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const suggestions: CheckSuggestion[] = data ?? [];
  const outcomes = await loadOutcomes(
    db,
    suggestions.map((s) => s.id),
  );
  const names = await loadNames(
    db,
    outcomes.map((o) => o.recorded_by),
  );
  return { suggestions, outcomes, names };
}

/**
 * The one-time upload of the browser log (D3, D11, O11). Only suggestions this person sees and that are accepted go;
 * undecided ones (pending, snoozed) wait for the next run (review C1) and the rest is «outside». One row per request, so one error never stops the others. A row the team already has is
 * left as it is (ON CONFLICT DO NOTHING) and counts neither as uploaded nor as outside. The local log is never touched.
 */
export async function migrateLocalOutcomes(
  db: Db,
  entries: LocalEntry[],
): Promise<Required<MigrationResult> & { waitingIds: string[] }> {
  const result = { uploaded: 0, outside: 0, failed: 0, waiting: 0, waitingIds: [] as string[] };
  if (!entries.length) return result;
  const status = new Map<string, string>();
  const ids = entries.map((e) => e.id).filter((id) => UUID.test(id));
  try {
    for (const part of chunks(ids)) {
      const { data, error } = await db.from("suggestions").select("id,status").in("id", part);
      if (error) throw error;
      for (const r of data ?? []) status.set(r.id, r.status);
    }
  } catch {
    // Without knowing which are accepted nothing is tried: everything is retried next time.
    return { ...result, failed: entries.length };
  }
  for (const e of entries) {
    const st = status.get(e.id);
    // Review C1: still undecided (pending, snoozed) waits for the next run; it is not «fuera».
    if (st === "pending" || st === "snoozed") {
      result.waiting++;
      result.waitingIds.push(e.id);
      continue;
    }
    if (!st || !isAccepted(st)) {
      result.outside++;
      continue;
    }
    // Narrow cast: org_id and recorded_by are set by the 0130 trigger and are not granted to the browser on INSERT,
    // so they must not travel; the generated Insert type asks for them.
    const row = {
      suggestion_id: e.id,
      outcome: e.outcome,
      draft_edited: e.edited,
      recorded_at: e.at,
    } as unknown as TablesInsert<"suggestion_outcomes">;
    try {
      const { data, error } = await db
        .from("suggestion_outcomes")
        .upsert(row, { onConflict: "suggestion_id", ignoreDuplicates: true })
        .select("id");
      if (error) result.failed++;
      else if (data?.length) result.uploaded++;
    } catch {
      result.failed++;
    }
  }
  return result;
}

/** Counts for Métricas (D4): aggregates only, through the SECURITY DEFINER function. `to` is exclusive. */
export async function loadOutcomeCounts(db: Db, orgId: string, from: Date, to: Date) {
  const { data, error } = await db.rpc("suggestion_outcome_counts", {
    p_org: orgId,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error) throw error;
  return data ?? [];
}
