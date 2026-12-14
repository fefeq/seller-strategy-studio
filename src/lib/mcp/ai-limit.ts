// specs/mcp-gasto: the brake of the MCP tools that call the AI (an external assistant can call them in a loop).
// The check runs inside ask(), so it only counts and stops when a model is really going to be paid.
import type { AiGate } from "@/lib/ai-usage";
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

/** Calls already let through whose row is not written yet. Per server instance. */
const inFlight = new Map<string, number>();

// The privileged client: the count is the person's, in every company they belong to (RLS only shows the active one).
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
  return { day: rows.length, hour: rows.filter((r) => r.created_at >= hourAgo).length };
}

/** One per tool call. `release` goes in a finally: by then the row of the call is written. */
export function mcpAiGate(who: { userId: string }, tool: string) {
  let held = 0;
  const release = () => {
    if (!held) return;
    const left = (inFlight.get(who.userId) ?? 0) - held;
    if (left > 0) inFlight.set(who.userId, left);
    else inFlight.delete(who.userId);
    held = 0;
  };
  const check = async () => {
    // Taken before reading, so requests that arrive together do not all see the same count.
    const others = inFlight.get(who.userId) ?? 0;
    inFlight.set(who.userId, others + 1);
    held++;
    let used;
    try {
      used = await recentCalls(who.userId);
    } catch (e) {
      console.error("MCP AI limit read failed", safeErrorLog(e));
      release();
      throw new Error(UNREAD);
    }
    const over =
      used.hour + others >= MCP_AI_PER_HOUR
        ? `Llegaste al límite de ${MCP_AI_PER_HOUR} pedidos con IA por hora. Prueba de nuevo en unos minutos.`
        : used.day + others >= MCP_AI_PER_DAY
          ? `Llegaste al límite de ${MCP_AI_PER_DAY} pedidos con IA por día. Prueba de nuevo más tarde.`
          : null;
    if (over) {
      release();
      throw new Error(over);
    }
  };
  return { tool, check, release } satisfies AiGate & { release: () => void };
}
