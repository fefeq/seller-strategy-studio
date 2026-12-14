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

/** «hoy», «hace 1 d», «hace 3 d». A date in the future counts as today. */
export function daysAgo(iso: string, now = new Date()) {
  const d = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
  return d === 0 ? "hoy" : `hace ${d} d`;
}

/** «Acme · Hecha hace 3 d · Con borrador editado · Marcó Ana · hace 2 d»; who marked it only when it was someone else. */
export function outcomeMeta(
  i: Pick<CheckItem, "approvedAt" | "outcome" | "draftEdited" | "recordedBy" | "recordedAt"> & {
    where: string | null;
  },
  {
    userId,
    nameOf,
    now = new Date(),
  }: { userId: string; nameOf: (id: string) => string; now?: Date },
) {
  return [
    i.where,
    `Hecha ${daysAgo(i.approvedAt, now)}`,
    i.draftEdited ? "Con borrador editado" : null,
    i.outcome && i.recordedBy && i.recordedBy !== userId && i.recordedAt
      ? `Marcó ${nameOf(i.recordedBy)} · ${daysAgo(i.recordedAt, now)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// ─── Local migration (D3, D11, O4, O7, O10, O11) ─────────────────────────────────────────────────

/** One mark per company and person: the ISO date of the last complete run (a date, not a boolean: O7). */
export const migrationMarkKey = (orgId: string, userId: string) =>
  `nokko-outcomes-migrated:${orgId}:${userId}`;

export function parseMark(raw: string | null): string | null {
  return raw && !Number.isNaN(Date.parse(raw)) && /^\d{4}-\d{2}-\d{2}T/.test(raw) ? raw : null;
}

export type LocalEntry = { id: string; outcome: Outcome; at: string; edited: boolean };

/** The entries to upload: all of them without a mark, else only the ones dated after it. */
export function planLocalMigration(log: OutcomeLog, mark: string | null): LocalEntry[] {
  const after = mark ? Date.parse(mark) : -Infinity;
  return Object.entries(log)
    .filter(([, r]) => Date.parse(r.at) > after)
    .map(([id, r]) => ({ id, outcome: r.outcome, at: r.at, edited: r.edited }));
}

export type MigrationResult = { uploaded: number; outside: number; failed: number };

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
