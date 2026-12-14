// The one record of what AI costs (specs/tope-ia-usd D2, D3): every call to a provider leaves one row in
// integration_usage, in USD, «measured» when the provider says what it charged and «sin dato» (cost null) when it
// does not. Only counters and cost: never a prompt, an answer or the provider's error text.
import type { Db } from "@/lib/org-data";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { logUsage, type Trigger } from "@/lib/orchestrator/usage";

/** An id the ledger of a gated call cannot go without: never empty, so no column default fills it in. */
export type LedgerId = string & { readonly ledgerId: true };
export function ledgerId(value: string): LedgerId {
  if (!value) throw new Error("No se pudo identificar la empresa o la persona de este pedido.");
  return value as LedgerId;
}

/** A caller with its own brake (the MCP tools, specs/mcp-gasto): asked right before a model is paid. */
export type AiGate = {
  /** The tool name the row of the call carries: what the brake counts. */
  tool: string;
  check: () => Promise<void>;
  /** Where the row of the call is written: it must not depend on the caller's session, or it could be skipped. */
  ledger: () => Promise<{ db: Db; orgId: LedgerId; userId: LedgerId }>;
  /** Told whether the row was written, so the brake counts the call once, from one place. */
  recorded: (saved: boolean) => void;
};

export type AiUsage = {
  db: Db;
  /** null = the caller's current company (a person's request through their own client). */
  orgId: string | null;
  userId: string | null;
  /** «automatic» = nobody asked for this call: it is the one the monthly cap stops. */
  trigger: Trigger;
  need: string;
  /** Only for the pilot's actions, whose measured history estimates the next one. */
  tool?: string;
  /** The caller must not go on without the row (the pilot). Automatic calls never do. */
  required?: boolean;
  /** The caller already passed assertAiAllowed for this call (the pilot, before reserving). */
  capChecked?: boolean;
  gate?: AiGate;
};

const amount = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;

/** What OpenRouter says it charged: the upstream price with the company's own key, else its own; else null. */
export function openrouterCost(usage: unknown): number | null {
  const u = usage as {
    is_byok?: unknown;
    cost?: unknown;
    cost_details?: { upstream_inference_cost?: unknown };
  } | null;
  if (u?.is_byok === true) return amount(u.cost_details?.upstream_inference_cost);
  return u?.is_byok === false ? amount(u.cost) : null;
}

export async function logAiCall(a: AiUsage, cost: number | null) {
  const tool = a.gate?.tool ?? a.tool;
  let saved = false;
  try {
    saved = await logUsage(
      a.gate ? await a.gate.ledger() : { db: a.db, orgId: a.orgId ?? "", userId: a.userId ?? "" },
      a.need,
      [
        {
          service: "ai",
          cost,
          kind: "measured",
          currency: "USD",
          volume: 1,
          ...(tool ? { tool } : {}),
        },
      ],
      a.trigger,
    );
  } catch (e) {
    console.error("integration_usage insert failed", safeErrorLog(e));
  }
  // A gated call is a person waiting for an answer already paid for: it is given, and the brake remembers the call.
  if (a.gate) return a.gate.recorded(saved);
  // Automatic AI that cannot be recorded would never reach the cap: it stops instead of going on unseen.
  if (!saved && (a.required || a.trigger === "automatic"))
    throw new Error(
      "No se pudo registrar el coste de IA. Revisa la actividad antes de volver a intentarlo.",
    );
}

/** The cost in the last chunks of a chat stream (OpenRouter's usage accounting); null when it says none. */
async function streamCost(body: ReadableStream<Uint8Array>): Promise<number | null> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let cost: number | null = null;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? "\n" : decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:") || !line.includes('"usage"')) continue;
        try {
          cost = openrouterCost((JSON.parse(line.slice(5)) as { usage?: unknown }).usage) ?? cost;
        } catch {
          /* not JSON */
        }
      }
      if (done) return cost;
    }
  } catch {
    // The stream was cut: what was charged is unknown.
    return cost;
  }
}

/**
 * `fetch` for an SDK that talks to a provider by itself (the chat agent): one row per request that was answered or
 * got no answer; a rejected one is not a charge. The rows being written are pushed to `writes` to be awaited.
 */
export function meteredFetch(
  usage: AiUsage,
  base: typeof fetch,
  writes: Promise<unknown>[],
): typeof fetch {
  return async (input, init) => {
    let res: Response;
    try {
      res = await base(input, init);
    } catch (e) {
      await logAiCall(usage, null);
      throw e;
    }
    if (!res.ok) return res;
    if (!res.body) {
      await logAiCall(usage, null);
      return res;
    }
    const [forCaller, forCost] = res.body.tee();
    const write = streamCost(forCost).then((cost) => logAiCall(usage, cost));
    // The turn awaits it later; this keeps an early refusal from being reported as unhandled meanwhile.
    write.catch(() => undefined);
    writes.push(write);
    return new Response(forCaller, res);
  };
}
