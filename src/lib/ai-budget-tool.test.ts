// @vitest-environment node
// tope-ia-usd D6: the agent's integration_budget answers the AI month too, in USD.
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";
import { NEED_TOOLS } from "@/lib/agent/tools/needs";

const run = (fail?: Fail) => {
  const { db } = fakeDb(
    {
      org_budgets: [{ org_id: "o1", monthly_limit: 50, ai_monthly_limit_usd: 2 }],
      integration_usage: [
        {
          id: "a",
          org_id: "o1",
          service: "ai",
          currency: "USD",
          cost: 2.004,
          cost_kind: "measured",
          created_at: new Date().toISOString(),
        },
      ],
    },
    fail ? { fail } : {},
  );
  const tool = NEED_TOOLS.find((t) => t.name === "integration_budget")!;
  return tool.run({ db, orgId: "o1", userId: "u1", roles: ["ae"], currency: "EUR" }, {} as never);
};

afterEach(() => vi.restoreAllMocks());

describe("integration_budget", () => {
  it("adds the AI spend, its cap and the pause, apart from the EUR figures", async () => {
    expect(await run()).toMatchObject({
      gastado_eur: 0,
      limite_eur: 50,
      automatico_en_pausa: false,
      gastado_ia_usd: 2,
      limite_ia_usd: 2,
      ia_en_pausa: true,
      llamadas_ia_sin_dato: 0,
    });
  });

  it("an unreadable AI spend is «sin dato», never 0", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await run((o) => (o.table === "custom_play_costs" ? { message: "boom" } : null));
    expect(r).toMatchObject({
      limite_eur: 50,
      gastado_ia_usd: null,
      limite_ia_usd: null,
      ia_en_pausa: true,
      llamadas_ia_sin_dato: null,
    });
  });
});
