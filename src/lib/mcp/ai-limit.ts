// specs/mcp-gasto: the brake of the MCP tools that call the AI (an external assistant can call them in a loop).
// The check runs inside ask(), so it only counts and stops when a model is really going to be paid.
import { UserError } from "@/lib/errors";
import { aiPaused, type AiPauseReason } from "@/lib/ai-budget";
import { ledgerId, type AiGate } from "@/lib/ai-usage";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import type { Db } from "@/lib/org-data";

/** D3: per person, over a rolling window, counted from the rows integration_usage already keeps. */
export const MCP_AI_PER_HOUR = 30;
export const MCP_AI_PER_DAY = 200;

export const MCP_AI_TOOLS: readonly string[] = [
  "draft_proposal",
  "draft_followup",
  "drive_read_file",
];

const HOUR = 3_600_000;
const UNREAD = "No pude comprobar tu límite de pedidos con IA. Prueba de nuevo en unos minutos.";

/**
 * D2: by MCP the monthly AI cap stops these tools even when a person asks (in the app and Telegram they keep
 * running). Who is told what follows the line of Inicio (FL-84 the Owner sees the cap, FL-85 everyone else).
 */
function capText(reason: AiPauseReason, roles: string[]) {
  if (reason === "unread")
    return "No pude leer el gasto de IA del mes. Prueba de nuevo en unos minutos.";
  return `Se llegó al tope mensual de IA. ${
    roles.includes("owner")
      ? "Ver el tope: https://nokko.ai/integrations#tope-ia"
      : "Pídele al Owner que lo revise."
  }`;
}

/** Calls already let through whose row is not written yet. Per server instance. */
const inFlight = new Map<string, number>();
/** When the calls whose row could not be written were paid: they keep counting. Per server instance. */
const unwritten = new Map<string, number[]>();

function lostSince(userId: string, since: number) {
  const day = Date.now() - 24 * HOUR;
  const kept = (unwritten.get(userId) ?? []).filter((t) => t >= day);
  if (kept.length) unwritten.set(userId, kept);
  else unwritten.delete(userId);
  return kept.filter((t) => t >= since).length;
}

// The privileged client: the count is the person's, in every company they belong to (RLS only shows the active one),
// and the row of each call is written with it, so switching company mid-call cannot make RLS drop it.
const admin = async () =>
  (await import("@/integrations/supabase/client.server")).supabaseAdmin as unknown as Db;

async function recentCalls(userId: string) {
  const { data, error } = await (
    await admin()
  )
    .from("integration_usage")
    .select("created_at")
    .eq("user_id", userId)
    .in("tool", [...MCP_AI_TOOLS])
    .gte("created_at", new Date(Date.now() - 24 * HOUR).toISOString())
    .order("created_at", { ascending: false })
    .limit(MCP_AI_PER_DAY);
  if (error) throw new Error(error.message);
  const hourAgo = new Date(Date.now() - HOUR).toISOString();
  const rows = data ?? [];
  return {
    day: rows.length + lostSince(userId, 0),
    hour:
      rows.filter((r) => r.created_at >= hourAgo).length + lostSince(userId, Date.parse(hourAgo)),
  };
}

/** One per tool call. `release` goes in a finally: by then the row of the call is written. */
export function mcpAiGate(who: { userId: string; orgId: string; roles: string[] }, tool: string) {
  const orgId = ledgerId(who.orgId);
  const userId = ledgerId(who.userId);
  let held = 0;
  const release = (n = held) => {
    if (!n || !held) return;
    const left = (inFlight.get(userId) ?? 0) - n;
    if (left > 0) inFlight.set(userId, left);
    else inFlight.delete(userId);
    held -= n;
  };
  // From here on the call is counted by its row (or as unwritten), no longer as in flight.
  const recorded = (saved: boolean) => {
    if (!saved) unwritten.set(userId, [...(unwritten.get(userId) ?? []), Date.now()]);
    release(Math.min(held, 1));
  };
  const check = async () => {
    // Taken before reading, so requests that arrive together do not all see the same count.
    const others = inFlight.get(userId) ?? 0;
    inFlight.set(userId, others + 1);
    held++;
    let used;
    try {
      used = await recentCalls(userId);
    } catch (e) {
      console.error("MCP AI limit read failed", safeErrorLog(e));
      release();
      throw new UserError(UNREAD);
    }
    const over =
      used.hour + others >= MCP_AI_PER_HOUR
        ? `Llegaste al límite de ${MCP_AI_PER_HOUR} pedidos con IA por hora. Prueba de nuevo en unos minutos.`
        : used.day + others >= MCP_AI_PER_DAY
          ? `Llegaste al límite de ${MCP_AI_PER_DAY} pedidos con IA por día. Prueba de nuevo más tarde.`
          : null;
    const paused = over ? null : await aiPaused({ db: await admin(), orgId: orgId });
    const stop = over ?? (paused ? capText(paused, who.roles) : null);
    if (stop) {
      release();
      throw new UserError(stop);
    }
  };
  const ledger = async () => ({ db: await admin(), orgId, userId });
  return { tool, check, ledger, recorded, release: () => release() } satisfies AiGate & {
    release: () => void;
  };
}
