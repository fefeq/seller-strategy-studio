// specs/sugerencia-resultado (F-024): how a suggestion turned out, stored per company in suggestion_outcomes
// (migration 0130). Pure rules shared by «¿Cómo salió?» (Para mí), the Resultado column (Equipo), the Métricas panel
// and the one-time migration of the browser log (src/lib/daily-queue.ts). The browser writes only through
// record_suggestion_outcome; the migration inserts one row at a time with ON CONFLICT DO NOTHING (O11).
import type { Json } from "@/integrations/supabase/types";
import { OUTCOMES, type Outcome, type OutcomeLog } from "@/lib/daily-queue";

/** «Aceptada» (D6, S9): the one rule of the policies and of suggestion_outcome_counts. */
export const ACCEPTED_STATUSES = ["approved", "resolved"] as const;
export const isAccepted = (status: string) =>
  (ACCEPTED_STATUSES as readonly string[]).includes(status);

/** D9: «¿Cómo salió?» lists what was approved in the last 30 days. */
export const OUTCOME_WINDOW_DAYS = 30;

const DAY = 86_400_000;

export const toOutcome = (v: unknown): Outcome | null =>
  OUTCOMES.some((o) => o.id === v) ? (v as Outcome) : null;

export const outcomeLabel = (o: Outcome) => OUTCOMES.find((x) => x.id === o)?.label ?? o;

/**
 * D13: suggestions keep no approval date; updated_at is the last status change, so it is the best date there is
 * (a later reassignment or edit moves it too). Without it, created_at.
 */
export const approvedAt = (s: { updated_at: string | null; created_at: string }) =>
  s.updated_at || s.created_at;

export type OutcomeRow = {
  suggestion_id: string;
  outcome: string | null;
  draft_edited: boolean;
  recorded_by: string;
  recorded_at: string;
};

export type CheckSuggestion = {
  id: string;
  title: string;
  status: string;
  user_id: string | null;
  link: string | null;
  strategy: Json | null;
  detector: string;
  dedupe_key: string;
  created_at: string;
  updated_at: string | null;
};

export type CheckItem = {
  id: string;
  title: string;
  approvedAt: string;
  outcome: Outcome | null;
  draftEdited: boolean;
  recordedBy: string | null;
  recordedAt: string | null;
  row: CheckSuggestion;
};

/**
 * «¿Cómo salió?» (D8, D9): my approved suggestions and the unassigned ones, approved in the last 30 days. «Resueltas
 * solas» are marked only from Equipo. Unmarked first; inside each group, newest approval first.
 */
export function checkList(
  suggestions: CheckSuggestion[],
  outcomes: OutcomeRow[],
  { userId, now = new Date() }: { userId: string; now?: Date },
): CheckItem[] {
  const by = new Map(outcomes.map((o) => [o.suggestion_id, o]));
  const from = now.getTime() - OUTCOME_WINDOW_DAYS * DAY;
  return suggestions
    .filter(
      (s) =>
        s.status === "approved" &&
        (!s.user_id || s.user_id === userId) &&
        new Date(approvedAt(s)).getTime() >= from,
    )
    .map((s) => {
      const o = by.get(s.id);
      return {
        id: s.id,
        title: s.title,
        approvedAt: approvedAt(s),
        outcome: toOutcome(o?.outcome),
        draftEdited: o?.draft_edited ?? false,
        recordedBy: o?.recorded_by ?? null,
        recordedAt: o?.recorded_at ?? null,
        row: s,
      };
    })
    .sort(
      (a, b) =>
        Number(!!a.outcome) - Number(!!b.outcome) ||
        new Date(b.approvedAt).getTime() - new Date(a.approvedAt).getTime(),
    );
}

/** Non-breaking space: «hace 6 d» never splits across lines (Varo V8). */
const NB = "\u00a0";

/** «hoy», «hace 1 d», «hace 3 d» (with non-breaking spaces). A date in the future counts as today. */
export function daysAgo(iso: string, now = new Date()) {
  const d = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
  return d === 0 ? "hoy" : `hace${NB}${d}${NB}d`;
}

const fold = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** «Acme · Hecha hace 3 d · Con borrador editado · Marcó Ana · hace 2 d»; who marked it only when it was someone else. */
export function outcomeMeta(
  i: Pick<CheckItem, "approvedAt" | "outcome" | "draftEdited" | "recordedBy" | "recordedAt"> & {
    where: string | null;
    /** The row's title: a record name already in it is not repeated (Varo V7). */
    title?: string;
  },
  {
    userId,
    nameOf,
    now = new Date(),
  }: { userId: string; nameOf: (id: string) => string; now?: Date },
) {
  const where = i.where && !(i.title && fold(i.title).includes(fold(i.where))) ? i.where : null;
  return [
    where,
    `Hecha${NB}${daysAgo(i.approvedAt, now)}`,
    i.draftEdited ? "Con borrador editado" : null,
    i.outcome && i.recordedBy && i.recordedBy !== userId && i.recordedAt
      ? `Marcó${NB}${nameOf(i.recordedBy)} · ${daysAgo(i.recordedAt, now)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// ─── Local migration (D3, D11, O4, O7, O10, O11) ─────────────────────────────────────────────────

/**
 * One mark per company and person (O7): the ISO date of the last complete run and the suggestions that were still
 * undecided then (pending or snoozed), which are tried again on every run until they are decided (review C1: an
 * entry is never lost because it was marked before its suggestion was approved).
 */
export const migrationMarkKey = (orgId: string, userId: string) =>
  `nokko-outcomes-migrated:${orgId}:${userId}`;

export type MigrationMark = { at: string | null; pending: string[] };

const isIso = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));

/** Reads the mark; the first version stored only the date. Anything else is no mark. */
export function parseMark(raw: string | null): MigrationMark {
  if (isIso(raw)) return { at: raw, pending: [] };
  try {
    const v: unknown = JSON.parse(raw ?? "");
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      return {
        at: isIso(o.at) ? o.at : null,
        pending: Array.isArray(o.pending)
          ? o.pending.filter((x): x is string => typeof x === "string")
          : [],
      };
    }
  } catch {
    /* not JSON: no mark */
  }
  return { at: null, pending: [] };
}

export const serializeMark = (m: MigrationMark) => JSON.stringify(m);

export type LocalEntry = { id: string; outcome: Outcome; at: string; edited: boolean };

/** The entries to upload: those dated after the mark (all without one) and those still undecided at the last run. */
export function planLocalMigration(log: OutcomeLog, mark: MigrationMark): LocalEntry[] {
  const after = mark.at ? Date.parse(mark.at) : -Infinity;
  const pending = new Set(mark.pending);
  return Object.entries(log)
    .filter(([id, r]) => Date.parse(r.at) > after || pending.has(id))
    .map(([id, r]) => ({ id, outcome: r.outcome, at: r.at, edited: r.edited }));
}

/** `waiting`: undecided suggestions (pending or snoozed); they are neither uploaded nor «fuera» and go next time. */
export type MigrationResult = {
  uploaded: number;
  outside: number;
  failed: number;
  waiting?: number;
};

const RETRY = (n: number) =>
  `No pudimos subir ${n}; lo intentamos de nuevo la próxima vez que abras Sugerencias.`;

/**
 * The one toast of the migration (Maga U6): what went up, what stayed out because it was not accepted, what failed.
 * What the team had already recorded is neither: it is not lost. Nothing to say → null.
 */
export function migrationNotice(r: MigrationResult): { title: string; lines: string[] } | null {
  const lines: string[] = [];
  if (r.outside > 0)
    lines.push(
      r.outside === 1
        ? "1 quedó fuera porque esa sugerencia no se aceptó."
        : `${r.outside} quedaron fuera porque esas sugerencias no se aceptaron.`,
    );
  if (r.failed > 0) lines.push(RETRY(r.failed));
  if (r.uploaded > 0)
    return {
      title:
        r.uploaded === 1
          ? "Subimos 1 resultado que tenías sólo en este navegador. Ahora lo ve tu equipo."
          : `Subimos ${r.uploaded} resultados que tenías sólo en este navegador. Ahora los ve tu equipo.`,
      lines,
    };
  const [title, ...rest] = lines;
  return title ? { title, lines: rest } : null;
}

// ─── Métricas (D4, D10) ──────────────────────────────────────────────────────────────────────────

/** The panel's order (Varo): the strongest result first, the absence last. */
export const COUNT_ORDER: Outcome[] = ["meeting", "replied", "objection", "no_reply"];

/**
 * Counts of suggestion_outcome_counts: the four rows of accepted suggestions, their total, and apart the outcomes of
 * suggestions that were reopened (not accepted any more), which never add to the rows. No rates: the function does
 * not give how many accepted suggestions have no outcome (D4).
 */
export function countsView(rows: { outcome: string; accepted: boolean; n: number }[]) {
  const n = (o: Outcome, accepted: boolean) =>
    rows.filter((r) => r.outcome === o && r.accepted === accepted).reduce((s, r) => s + r.n, 0);
  const view = COUNT_ORDER.map((id) => ({ id, label: outcomeLabel(id), n: n(id, true) }));
  return {
    rows: view,
    total: view.reduce((s, r) => s + r.n, 0),
    reopened: COUNT_ORDER.reduce((s, o) => s + n(o, false), 0),
  };
}
