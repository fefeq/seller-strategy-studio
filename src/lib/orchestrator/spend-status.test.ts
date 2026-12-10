// @vitest-environment node
// G-001: a month too long to read whole closes the brake, and the screen gets an error, never a month at 0.
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ budget: null as unknown }));
// Server functions become their bare handler.
vi.mock("@tanstack/react-start", () => {
  const chain = {
    middleware: () => chain,
    inputValidator: () => chain,
    handler: (fn: unknown) => fn,
  };
  return { createServerFn: () => chain };
});
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/agent.functions", () => ({
  userCtx: async () => ({ db: {}, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" }),
}));
vi.mock("@/lib/orchestrator/runner", async (original) => {
  const real = await original<typeof import("./runner")>();
  return {
    ...real,
    monthBudget: (c: never) => (h.budget ? Promise.resolve(h.budget) : real.monthBudget(c)),
  };
});

import { orchestratorStatus } from "@/lib/orchestrator.functions";

/** Every page of spend comes back full, so the ceiling is reached with the month still unread. */
function endlessDb() {
  const q = (table: string) => {
    const chain: Record<string, unknown> = {};
    let size = 0;
    for (const m of ["select", "eq", "gte", "order"]) chain[m] = () => chain;
    chain.range = (from: number, to: number) => {
      size = to - from + 1;
      return chain;
    };
    chain.maybeSingle = async () => ({ data: { monthly_limit: 100 }, error: null });
    chain.then = (resolve: (v: unknown) => unknown) =>
      resolve({
        data:
          table === "integration_usage"
            ? Array.from({ length: size }, () => ({
                cost: 0,
                currency: "EUR",
                cost_kind: "measured",
              }))
            : [],
        error: null,
      });
    return chain;
  };
  return { from: q };
}

describe("spend that cannot be read whole", () => {
  it("a truncated month pauses automatic work", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { monthBudget } = await vi.importActual<typeof import("./runner")>("./runner");
    const b = await monthBudget({ db: endlessDb(), orgId: "o1" } as never);
    expect(b).toMatchObject({ paused: true, readFailed: true, complete: false, remaining: 0 });
    vi.restoreAllMocks();
  });

  it("orchestratorStatus throws instead of answering with a month at 0", async () => {
    h.budget = { readFailed: true, rows: [], spent: 0 };
    await expect(
      (orchestratorStatus as unknown as (a: unknown) => Promise<unknown>)({
        context: { supabase: {}, userId: "u1" },
      }),
    ).rejects.toThrow("No se ha podido leer el gasto del mes");
  });
});
