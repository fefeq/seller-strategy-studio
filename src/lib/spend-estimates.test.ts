import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { spendByService, spendTotals, type SpendRow } from "./spend";
import { monthBudget } from "@/lib/orchestrator/runner";

// G-005, CA5 (D3): fixed estimates are shown apart as «aprox.»; they never add to the real spend nor count for
// the limit, and they leave the budget marked incomplete.
const row = (cost: number | null, cost_kind: SpendRow["cost_kind"], currency = "EUR") => ({
  cost,
  cost_kind,
  currency,
});

describe("estimates stay apart", () => {
  it("spendTotals sums measured and estimated amounts separately", () => {
    const t = spendTotals([row(2, "measured"), row(0.05, "estimate")]);
    expect(t.totals).toEqual({ EUR: 2 });
    expect(t.estimates).toEqual({ EUR: 0.05 });
    expect(t.complete).toBe(false);
  });

  it("an estimate never reaches the limit", async () => {
    const { db } = fakeDb({
      org_budgets: [{ org_id: "o1", monthly_limit: 1 }],
      integration_usage: [
        { id: "u1", org_id: "o1", created_at: new Date().toISOString(), ...row(5, "estimate") },
      ],
    });
    const b = await monthBudget({
      db,
      orgId: "o1",
      userId: "u1",
      roles: ["owner"],
      currency: "EUR",
    });
    expect(b).toMatchObject({ spent: 0, paused: false, warn: false, complete: false });
    expect(b.estimates).toEqual({ EUR: 5 });
  });

  it("by service: real, approximate and «sin dato» are three different numbers", () => {
    const r = spendByService([
      { service: "apollo", trigger: "automatic", ...row(1, "measured") },
      { service: "apollo", trigger: "automatic", ...row(0.02, "estimate") },
      { service: "apollo", trigger: "manual", ...row(null, "unknown") },
    ]);
    expect(r.byService.apollo).toEqual({ calls: 3, cost: 1, approx: 0.02, unknown: 1 });
    expect(r.automatic).toBe(1);
    expect(r.automaticApprox).toBe(0.02);
  });
});
