// specs/bucle-visible D8, D10, D14, D15: what the Monday report adds for Owner and Sales Leader, in words. Pure.
// The shared body of the report (weekly-report.ts) does not change: this block goes only in their mail, their Telegram and
// their line of Inicio (D14). Figures are only those that can be computed (new deals per segment, new leads); a missing
// comparison is «sin dato» and replies are never counted (M16).
import { BLOCK_LABEL, fieldLabel, shownValue } from "@/lib/strategy-labels";
import type { ChangePayload, ChangeTable, Value } from "@/lib/strategy-execute";

const DAY = 86_400_000;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «8 dic» in UTC (mail and Telegram); the screens use the person's own clock (shortDateLocal). */
export const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
/** «16 dic, 17:34» with the browser's clock. */
export const shortDateTimeLocal = (iso: string) => {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hh}:${mm}`;
};
export const shortDateLocal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/** D15 (4): the deep link of one queue item. */
export const inboxLink = (key: string) => `/inbox?item=${encodeURIComponent(key)}`;

export type ReviewWeekStatus =
  "fresh" | "reused" | "no_data" | "paused_cap" | "paused_unread" | "not_run" | "not_run_unread";
export const REVIEW_WEEK_STATUSES: readonly ReviewWeekStatus[] = [
  "fresh",
  "reused",
  "no_data",
  "paused_cap",
  "paused_unread",
  "not_run",
  "not_run_unread",
];
export const readWeekStatus = (v: unknown): ReviewWeekStatus | null =>
  (REVIEW_WEEK_STATUSES as readonly unknown[]).includes(v) ? (v as ReviewWeekStatus) : null;

export const NO_PROPOSALS = "La revisión del lunes no propone cambios esta semana.";

/** Why there is nothing to decide, in the same words everywhere (Maga, «Estados y textos»); null when it ran. */
export function reviewStatusText(s: ReviewWeekStatus | null): string | null {
  switch (s) {
    case "paused_cap":
      return "La revisión de estrategia espera: se llegó al tope de IA.";
    case "paused_unread":
      return "La revisión de estrategia espera: no pude leer el gasto de IA.";
    case "reused":
      return "Sin datos nuevos desde la última revisión: nada que proponer.";
    case "no_data":
      return "Todavía no hay datos para revisar tu estrategia.";
    case "not_run":
      return "La revisión de estrategia no corrió esta semana.";
    case "not_run_unread":
      return "La revisión de estrategia no corrió esta semana: no pude leer el gasto de IA.";
    default:
      return null;
  }
}

type DealLite = { segment_id: string | null; created_at: string };
type LeadLite = { created_at: string };

const delta = (now: number, before: number | null) =>
  before === null
    ? "(vs. la semana pasada: sin dato)"
    : now === before
      ? "(igual que la semana pasada)"
      : `(${now > before ? "+" : "−"}${Math.abs(now - before)} vs. la semana pasada)`;

/**
 * «Esto pasó» (D8): new deals per segment and new leads this week against the week before, at most 3 lines. The week
 * before is only compared when the company already had records then; otherwise «sin dato».
 */
export function weekDeltas(i: {
  deals: DealLite[];
  leads: LeadLite[];
  segments: { id: string; name: string }[];
  now: Date;
}): string[] {
  const t = i.now.getTime();
  const weekAgo = new Date(t - 7 * DAY).toISOString();
  const twoAgo = new Date(t - 14 * DAY).toISOString();
  const nowIso = i.now.toISOString();
  const thisWeek = (at: string) => at >= weekAgo && at <= nowIso;
  const lastWeek = (at: string) => at >= twoAgo && at < weekAgo;
  const known = [...i.deals, ...i.leads].some((r) => r.created_at < weekAgo);
  const names = new Map(i.segments.map((s) => [s.id, s.name]));
  const bySeg = new Map<string, { now: number; before: number }>();
  for (const d of i.deals) {
    const k = d.segment_id ?? "";
    const c = bySeg.get(k) ?? { now: 0, before: 0 };
    if (thisWeek(d.created_at)) c.now++;
    else if (lastWeek(d.created_at)) c.before++;
    bySeg.set(k, c);
  }
  const lines = [...bySeg]
    .filter(([, c]) => c.now > 0)
    .sort(
      (a, b) =>
        b[1].now - a[1].now || Math.abs(b[1].now - b[1].before) - Math.abs(a[1].now - a[1].before),
    )
    .slice(0, 2)
    .map(
      ([k, c]) =>
        `${names.get(k) ?? "Sin segmento"}: ${c.now} ${c.now === 1 ? "deal nuevo" : "deals nuevos"} ${delta(c.now, known ? c.before : null)}`,
    );
  const leadsNow = i.leads.filter((l) => thisWeek(l.created_at)).length;
  const leadsBefore = i.leads.filter((l) => lastWeek(l.created_at)).length;
  if (leadsNow || leadsBefore)
    lines.push(`Leads nuevos: ${leadsNow} ${delta(leadsNow, known ? leadsBefore : null)}`);
  return lines.slice(0, 3);
}

export type WeekProposal = {
  /** The suggestion id: its queue key is «s:<id>». */
  id: string;
  title: string;
  change?: ChangePayload;
  before?: Record<string, Value>;
};
export type WeekChange = { table: string | null; applied_at: string | null };
export type WeekBlock = {
  status: ReviewWeekStatus | null;
  happened: string[];
  proposals: WeekProposal[];
  changes: WeekChange[];
  appUrl: string;
};

/** «Win rate objetivo: 25 → 30» for every field of a change (D6: labels, never keys). */
export function changeLine(p: Pick<WeekProposal, "change" | "before">): string | null {
  if (!p.change) return null;
  const c = p.change;
  return Object.entries(c.values)
    .map(
      ([k, v]) =>
        `${fieldLabel(c.table, k)}: ${c.op === "create" ? "No existe" : shownValue(p.before?.[k])} → ${shownValue(v)}`,
    )
    .join(" · ");
}

/** «Cambiaste tu ICP el 8 dic»: one line per block, its last change of the last 7 days. */
export function changedLines(changes: WeekChange[]): string[] {
  const last = new Map<string, string>();
  for (const c of changes) {
    if (!c.table || !c.applied_at || !(c.table in BLOCK_LABEL)) continue;
    if ((last.get(c.table) ?? "") < c.applied_at) last.set(c.table, c.applied_at);
  }
  return [...last].map(
    ([t, at]) => `Cambiaste tu ${BLOCK_LABEL[t as ChangeTable]} el ${shortDate(at)}.`,
  );
}

const url = (b: WeekBlock, p: WeekProposal) => `${b.appUrl}${inboxLink(`s:${p.id}`)}`;

/** The mail of Owner and Sales Leader, before the shared body (T15). Empty when there is nothing to say. */
export function leaderBlock(b: WeekBlock): string {
  const out: string[] = [...changedLines(b.changes)];
  if (b.happened.length && b.proposals.length) {
    if (out.length) out.push("");
    out.push("Esto pasó:", ...b.happened.map((h) => `· ${h}`));
  }
  if (b.proposals.length) {
    if (out.length) out.push("");
    out.push("Proponemos:");
    for (const p of b.proposals) {
      const line = changeLine(p);
      out.push(`· ${p.title}${line ? `. ${line}` : ""}. Decidir en Nokko: ${url(b, p)}`);
    }
  } else {
    const why = reviewStatusText(b.status) ?? (b.status === "fresh" ? NO_PROPOSALS : null);
    if (why) {
      if (out.length) out.push("");
      out.push(why);
    }
  }
  return out.join("\n").trim();
}

/** Telegram: one proposal and «y N más», only a link; nothing is decided there (D15). */
export function telegramBlock(b: WeekBlock): string {
  const out: string[] = [...changedLines(b.changes)];
  const [first, ...rest] = b.proposals;
  if (first) {
    out.push(
      `Proponemos: ${first.title}${rest.length ? ` · y ${rest.length} más` : ""}. Decide en Nokko: ${url(b, first)}`,
    );
  } else {
    const why = reviewStatusText(b.status) ?? (b.status === "fresh" ? NO_PROPOSALS : null);
    if (why) out.push(why);
  }
  return out.join("\n").trim();
}

/** D10 (E1, E2): the line of Inicio for Owner and Sales Leader, or nothing. */
export type WeekLine =
  | {
      kind: "proposals";
      happened: string[];
      first: { key: string; link: string; title: string };
      more: number;
    }
  | { kind: "status"; status: ReviewWeekStatus; text: string };

export function weekLine(b: Pick<WeekBlock, "status" | "happened" | "proposals">): WeekLine | null {
  const [first, ...rest] = b.proposals;
  if (first)
    return {
      kind: "proposals",
      happened: b.happened.slice(0, 1),
      first: { key: `s:${first.id}`, link: inboxLink(`s:${first.id}`), title: first.title },
      more: rest.length,
    };
  if (!b.status) return null;
  const text = reviewStatusText(b.status) ?? (b.status === "fresh" ? NO_PROPOSALS : null);
  return text ? { kind: "status", status: b.status, text } : null;
}

/** specs/bucle-visible D9 (P4, E11, E12): the line of a changed strategy block. */
export const NO_UNDO = "Ya no se puede deshacer: edítalo en este bloque.";
export const originText = (review: boolean) =>
  review ? "por la revisión con IA" : "por una sugerencia de estrategia";
/** R10: null when the date cannot be read, so a row never says «NaN undefined». */
export const markLine = (c: { applied_at: string | null; review: boolean }) =>
  c.applied_at && Number.isFinite(Date.parse(c.applied_at))
    ? `Cambiado el ${shortDateLocal(c.applied_at)} ${originText(c.review)}`
    : null;
export const moreChanges = (n: number) => `y ${n} ${n === 1 ? "cambio más" : "cambios más"}`;
