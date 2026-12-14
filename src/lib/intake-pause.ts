// specs/avisos-cupo S1–S3, S6, D7: what «paused by the daily limit» and «today's use» mean, once, for the Inicio card,
// the notice of Leads and Entrada de leads, and each connection's row. Pure; the pause itself is decided by the
// database (reserve_intake_quota).
import type { Tables } from "@/integrations/supabase/types";
import { LEAD_LIMITS, MAX_ACCOUNTS_PER_SEND } from "@/lib/leads";

/** S1: the columns a screen may read about a connection's quota. Never `*`, never the key hash. */
export const LEAD_SOURCE_COLUMNS =
  "id, name, kind, active, paused_reason, daily_limit, max_per_request, day_count, day_date" as const;
/** Entrada de leads also draws the rest of the row. */
export const ENTRY_SOURCE_COLUMNS =
  `${LEAD_SOURCE_COLUMNS}, mode, default_stage, token_hint, received_count, last_received_at` as const;

export type EntrySource = Pick<
  Tables<"lead_sources">,
  | "id"
  | "name"
  | "kind"
  | "active"
  | "paused_reason"
  | "daily_limit"
  | "max_per_request"
  | "day_count"
  | "day_date"
  | "mode"
  | "default_stage"
  | "token_hint"
  | "received_count"
  | "last_received_at"
>;

export type QuotaSource = {
  kind: string;
  daily_limit: number;
  max_per_request: number;
  day_count: number;
  day_date: string | null;
};

/** The largest daily limit a connection takes (the check of lead_sources.daily_limit). */
export const MAX_DAILY_LIMIT = 20000;

/** A write that answers without error and without rows changed nothing (RLS, another company, deleted row). */
export const NOT_UPDATED =
  "No se actualizó la conexión: puede que no tengas permiso o que ya no exista. Recarga la página.";

/** Who creates, pauses and reactivates connections (the «leaders update» policy of lead_sources). */
export function canManageSources(roles: readonly string[]) {
  return roles.some((r) => r === "owner" || r === "sales_leader" || r === "marketing");
}

/** S2: the manual pause leaves no reason; the daily limit writes one. */
export function isLimitPaused(s: { active: boolean; paused_reason: string | null }) {
  return !s.active && s.paused_reason != null;
}

/** S3: «today» is the UTC date the intake counts with (intake.server.ts), not the person's day. */
export function usedToday(s: Pick<QuotaSource, "day_count" | "day_date">, now = new Date()) {
  return s.day_date === now.toISOString().slice(0, 10) ? (s.day_count ?? 0) : 0;
}

/** Rows one send may bring: a stored value above what the link accepts counts as the cap. */
export function perSendLimit(s: Pick<QuotaSource, "kind" | "max_per_request">) {
  const cap = s.kind === "leads" ? LEAD_LIMITS.maxLeads : MAX_ACCOUNTS_PER_SEND;
  return Math.min(s.max_per_request, cap);
}

/** D8: the smallest daily limit that lets one full send in today. */
export function limitForFullSend(s: QuotaSource, now = new Date()) {
  return Math.min(usedToday(s, now) + perSendLimit(s), MAX_DAILY_LIMIT);
}

/** D7: used up or close to it = today has less room than one full send. */
export function quotaTight(s: QuotaSource, now = new Date()) {
  return s.daily_limit - usedToday(s, now) < perSendLimit(s);
}
