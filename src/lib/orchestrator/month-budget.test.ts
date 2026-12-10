import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { budgetState, planFor } from "./planner";
import { monthBudget } from "./runner";

const now = new Date().toISOString();
const usage = (n: number, cost: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u${String(i).padStart(5, "0")}`,
    org_id: "o1",
    created_at: now,
    cost,
    currency: "EUR",
    cost_kind: "measured",
  }));
const ctx = (db: never) => ({ db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" });
const budget = (monthly_limit: number | null) => [{ org_id: "o1", monthly_limit }];

describe("monthBudget: the brake fails closed (G-001, CA1)", () => {
  for (const table of ["org_budgets", "integration_usage", "inbox_reply_receipts"])
    it(`pauses automatic work when reading ${table} fails`, async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const { db } = fakeDb(
        { org_budgets: budget(100) },
        { fail: (o) => (o.table === table ? { message: "boom" } : null) },
      );
      const b = await monthBudget(ctx(db));
      expect(b).toMatchObject({ paused: true, readFailed: true, complete: false, remaining: 0 });
      const plan = planFor({
        need: "enrich_account",
        connected: ["apollo", "clay"],
        budget: { automatic: true, paused: b.paused, remaining: b.remaining },
      });
      expect(plan.steps).toEqual([]);
    });

  it("adds every row of the month, also past 1000", async () => {
    const { db } = fakeDb({ org_budgets: budget(100), integration_usage: usage(2345, 0.01) });
    const b = await monthBudget(ctx(db));
    expect(b.spent).toBeCloseTo(23.45, 6);
    expect(b.readFailed).toBe(false);
  });

  it("adds every inbox receipt too, also past 1000", async () => {
    const { db } = fakeDb({
      inbox_reply_receipts: Array.from({ length: 1500 }, (_, i) => ({
        id: `r${String(i).padStart(5, "0")}`,
        org_id: "o1",
        created_at: now,
        cost_usd: 0.01,
      })),
    });
    expect((await monthBudget(ctx(db))).otherCurrencies.USD).toBeCloseTo(15, 6);
  });

  it("a limit of 0 pauses; an empty limit does not (D1)", async () => {
    expect(budgetState(0, 0)).toMatchObject({ paused: true, remaining: 0 });
    expect(budgetState(0, null)).toMatchObject({ paused: false, warn: false });
    const zero = fakeDb({ org_budgets: budget(0) });
    expect((await monthBudget(ctx(zero.db))).paused).toBe(true);
    const empty = fakeDb({ org_budgets: budget(null) });
    expect((await monthBudget(ctx(empty.db))).paused).toBe(false);
  });
});
