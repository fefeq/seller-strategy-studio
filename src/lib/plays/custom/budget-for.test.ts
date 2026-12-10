import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { budgetFor } from "./adapters.server";

// G-006, CA6 (D6): custom plays use the single spend calculation: only EUR counts, «sin dato» is not 0.
const at = new Date().toISOString();
const usage = (id: string, cost: number | null, currency: string, cost_kind: string) => ({
  id,
  org_id: "o1",
  created_at: at,
  cost,
  currency,
  cost_kind,
});
const ctx = (db: never) => ({ db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" });
const limit = [{ org_id: "o1", monthly_limit: 10 }];

describe("budgetFor", () => {
  it("counts measured and estimated EUR, never USD, and reports unknown costs apart", async () => {
    const { db } = fakeDb({
      org_budgets: limit,
      integration_usage: [
        usage("a", 4, "EUR", "measured"),
        usage("b", 50, "USD", "measured"),
        usage("c", null, "EUR", "unknown"),
        usage("d", 5, "EUR", "estimate"),
      ],
    });
    expect(await budgetFor(ctx(db))).toMatchObject({
      spent: 4,
      counted: 9,
      remaining: 1,
      paused: false,
      unknown: 1,
      complete: false,
    });
  });

  it("pauses when the spend cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb(
      { org_budgets: limit },
      { fail: (o) => (o.table === "integration_usage" ? { message: "boom" } : null) },
    );
    expect((await budgetFor(ctx(db))).paused).toBe(true);
  });
});
