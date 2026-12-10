// Monthly AI cap in USD per company (specs/tope-ia-usd), apart from the EUR limit of the integrations: the two
// currencies are never added nor converted. Only measured charges count; a call without a measured cost is
// «sin dato», never zero nor an estimate (D8). At 100 % only automatic AI stops (D7), and an unreadable spend
// stops it too: the brake fails closed.
import type { Db } from "@/lib/org-data";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { fetchAll } from "@/lib/fetch-all";
import { budgetState } from "@/lib/orchestrator/planner";
import { spendTotals, type SpendRow } from "@/lib/spend";

/** `integration_usage.service` of an AI call. The provider names are rows written before this ledger had one. */
export const AI_SERVICES: readonly string[] = ["ai", "openrouter", "gemini", "lovable"];
export const isAiCharge = (r: { service: string; currency: string }) =>
  r.currency === "USD" && AI_SERVICES.includes(r.service);

/** Same rule as the EUR limit: warn at 80 %, pause at 100 %, 0 pauses, empty is no cap. */
export const aiBudgetState = (spentUsd: number, limitUsd: number | null) =>
  budgetState(spentUsd, limitUsd);

export const AI_PAUSED_CAP =
  "La IA automática está en pausa: se llegó al tope mensual de IA en US$. Sube el tope en Conexiones o espera al mes que viene; lo que pides tú sigue funcionando.";
export const AI_PAUSED_UNREAD =
  "La IA automática está en pausa porque no se ha podido leer el gasto de IA del mes. Se reintentará sola; lo que pides tú sigue funcionando.";

export type AiPauseReason = "cap" | "unread";

export class AiPausedError extends Error {
  constructor(readonly reason: AiPauseReason) {
    super(reason === "cap" ? AI_PAUSED_CAP : AI_PAUSED_UNREAD);
    this.name = "AiPausedError";
  }
}

type Scope = { db: Db; orgId: string };

/** Safety ceiling of one month of rows: past it the total is not trusted and the brake closes. */
const MAX_ROWS = 200_000;

const monthStart = () => {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  return start.toISOString();
};

async function readLimit(c: Scope): Promise<number | null> {
  const { data, error } = await c.db
    .from("org_budgets")
    .select("ai_monthly_limit_usd")
    .eq("org_id", c.orgId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  // The column (migration 0120) is not in the generated types until they are regenerated.
  const value = (data as unknown as { ai_monthly_limit_usd?: number | string | null } | null)
    ?.ai_monthly_limit_usd;
  return value == null ? null : Number(value);
}

/** Every AI charge of the month: the ledger, the inbox receipts and the AI steps of custom plays (D2). */
async function readCharges(c: Scope): Promise<SpendRow[]> {
  const since = monthStart();
  const [usage, receipts, plays] = await Promise.all([
    fetchAll(
      (from, to) =>
        c.db
          .from("integration_usage")
          .select("service,cost,currency,cost_kind")
          .eq("org_id", c.orgId)
          .eq("currency", "USD")
          .gte("created_at", since)
          .order("id")
          .range(from, to),
      MAX_ROWS,
    ),
    fetchAll(
      (from, to) =>
        c.db
          .from("inbox_reply_receipts")
          .select("cost_usd")
          .eq("org_id", c.orgId)
          .gte("created_at", since)
          .order("id")
          .range(from, to),
      MAX_ROWS,
    ),
    fetchAll(
      (from, to) =>
        c.db
          .from("custom_play_costs")
          .select("provider,amount,cost_kind")
          .eq("org_id", c.orgId)
          .gte("created_at", since)
          .order("id")
          .range(from, to),
      MAX_ROWS,
    ),
  ]);
  if (usage.truncated || receipts.truncated || plays.truncated)
    throw new Error("AI spend rows truncated");
  const charge = (cost: number | null): SpendRow => ({
    cost,
    currency: "USD",
    cost_kind: cost === null ? "unknown" : "measured",
  });
  return [
    ...usage.rows
      .filter(isAiCharge)
      .map((r) =>
        charge(r.cost == null || r.cost_kind !== "measured" ? null : Number(r.cost)),
      ),
    ...receipts.rows.map((r) => charge(r.cost_usd == null ? null : Number(r.cost_usd))),
    // «ai:sin_dato» is the placeholder of a saved proposal, not a call: the chat turn already counted it.
    ...plays.rows
      .filter((r) => r.cost_kind.startsWith("ai_") && r.provider !== "ai:sin_dato")
      .map((r) => charge(r.cost_kind === "ai_measured" ? Number(r.amount) : null)),
  ];
}

/** The month of AI in USD for one company (panel and agent). A failed read answers «paused» (`readFailed`). */
export async function monthAiBudget(c: Scope) {
  try {
    const [limit, rows] = await Promise.all([readLimit(c), readCharges(c)]);
    const t = spendTotals(rows);
    const spent = t.totals["USD"] ?? 0;
    return {
      spent,
      limit,
      unknown: t.unknown,
      complete: t.complete,
      readFailed: false,
      ...aiBudgetState(spent, limit),
    };
  } catch (e) {
    console.error("month AI budget read failed", safeErrorLog(e));
    return {
      spent: 0,
      limit: null,
      unknown: 0,
      complete: false,
      readFailed: true,
      remaining: 0,
      warn: false,
      paused: true,
      pct: 0,
    };
  }
}

/** Why automatic AI cannot run now, or null. Without a cap the spend is not even read. */
export async function aiPaused(c: Scope): Promise<AiPauseReason | null> {
  if (!c.orgId) return "unread";
  let limit: number | null;
  try {
    limit = await readLimit(c);
  } catch (e) {
    console.error("month AI budget read failed", safeErrorLog(e));
    return "unread";
  }
  if (limit === null) return null;
  const b = await monthAiBudget(c);
  return b.readFailed ? "unread" : b.paused ? "cap" : null;
}

/** Called before paying: stops automatic AI only; what a person asks for always runs (D7). */
export async function assertAiAllowed(
  a: { db: Db; orgId: string | null; trigger: "manual" | "automatic" },
) {
  if (a.trigger !== "automatic") return;
  const reason = await aiPaused({ db: a.db, orgId: a.orgId ?? "" });
  if (reason) throw new AiPausedError(reason);
}
