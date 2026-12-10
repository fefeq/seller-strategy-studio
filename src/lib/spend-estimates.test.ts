import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { spendByService, spendTotals, type SpendRow } from "./spend";
import { monthBudget } from "@/lib/orchestrator/runner";

// G-005, CA5 (D3): fixed estimates are shown apart as «aprox.»; they never add to the real spend, but the EUR ones
// count for the warning and the pause, and they leave the budget marked incomplete.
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

  const month = async (...rows: ReturnType<typeof row>[]) => {
    const { db } = fakeDb({
      org_budgets: [{ org_id: "o1", monthly_limit: 50 }],
      integration_usage: rows.map((r, i) => ({
        id: `u${i}`,
        org_id: "o1",
        created_at: new Date().toISOString(),
        ...r,
      })),
    });
    return monthBudget({ db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" });
  };

  it("45 € estimated against a limit of 50 € warns, and is not «spent»", async () => {
    const b = await month(row(45, "estimate"));
    expect(b).toMatchObject({ spent: 0, counted: 45, warn: true, paused: false, remaining: 5 });
    expect(b.estimates).toEqual({ EUR: 45 });
    expect(b.complete).toBe(false);
  });

  it("50 € estimated pauses what runs on its own", async () => {
    const b = await month(row(50, "estimate"));
    expect(b).toMatchObject({ spent: 0, counted: 50, paused: true, remaining: 0 });
  });

  it("measured and estimated EUR add up for the limit; USD and «sin dato» never do", async () => {
    const b = await month(
      row(10, "measured"),
      row(20, "estimate"),
      row(100, "estimate", "USD"),
      row(100, "measured", "USD"),
      row(null, "unknown"),
    );
    expect(b).toMatchObject({ spent: 10, counted: 30, warn: false, paused: false, unknown: 1 });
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
