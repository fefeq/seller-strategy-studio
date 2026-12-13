// specs/onboarding-v2 · CA5, D9, S5 · T11, T12, T13: the catalogue write of the review. A price is never defaulted, an
// existing name is never written over, only pricing roles may add, and only a created row can be undone.
import { describe, expect, it } from "vitest";
import { executeTool, TOOLS } from "@/lib/agent/tools";
import { isUndoRef, undoRefFor } from "@/lib/setup-undo";
import type { ToolCtx } from "@/lib/agent/tool-kit";

function ctx(roles: string[], names: string[] = []) {
  const inserts: Record<string, unknown>[] = [];
  const filters: Record<string, unknown> = {};
  const db = {
    from: () => ({
      select: () => {
        const q = {
          eq: (k: string, v: unknown) => ((filters[k] = v), q),
          then: (r: (x: unknown) => void) =>
            r({ data: names.map((name) => ({ name })), error: null }),
        };
        return q;
      },
      insert: (row: Record<string, unknown>) => {
        inserts.push(row);
        return {
          select: () => ({ single: async () => ({ data: { id: "p-new" }, error: null }) }),
        };
      },
    }),
  };
  // A recording fake implements only the query operations this tool uses.
  const c = { db, orgId: "org-a", userId: "user-a", roles, currency: "EUR" } as unknown as ToolCtx;
  return { c, inserts, filters };
}

describe("upsert_product", () => {
  it("is a write tool limited to the pricing roles", () => {
    const t = TOOLS.find((x) => x.name === "upsert_product")!;
    expect(t.kind).toBe("write");
    expect(t.roles).toEqual(["owner", "sales_leader", "deal_desk"]);
  });

  it("creates in the caller's company with the price given", async () => {
    const f = ctx(["owner"]);
    await executeTool(f.c, "upsert_product", {
      name: " Plan Pro ",
      price: 49,
      billing: "monthly",
    });
    expect(f.inserts).toEqual([
      { name: "Plan Pro", price: 49, billing: "monthly", org_id: "org-a" },
    ]);
    expect(f.filters).toEqual({ org_id: "org-a" });
  });

  it("without a price nothing is written (never the 0 of the column default)", async () => {
    const f = ctx(["owner"]);
    await expect(executeTool(f.c, "upsert_product", { name: "Plan Pro" })).rejects.toThrow();
    expect(f.inserts).toEqual([]);
  });

  it("F-010 (specs/uat-fede-1): a free plan is created at 0 when the price is given; a negative one is refused", async () => {
    const f = ctx(["owner"]);
    await executeTool(f.c, "upsert_product", { name: "Plan Gratis", price: 0, billing: "monthly" });
    expect(f.inserts).toEqual([
      { name: "Plan Gratis", price: 0, billing: "monthly", org_id: "org-a" },
    ]);
    await expect(
      executeTool(f.c, "upsert_product", { name: "Plan Raro", price: -1, billing: "monthly" }),
    ).rejects.toThrow();
    expect(f.inserts).toHaveLength(1);
  });

  it("an existing name is not written over", async () => {
    const f = ctx(["owner"], ["Plan Pro"]);
    await expect(
      executeTool(f.c, "upsert_product", { name: "plan pro ", price: 1 }),
    ).rejects.toThrow("ya está en Productos");
    expect(f.inserts).toEqual([]);
  });

  it("T13: a role without price permission is refused", async () => {
    const f = ctx(["ae"]);
    await expect(
      executeTool(f.c, "upsert_product", { name: "Plan Pro", price: 49 }),
    ).rejects.toThrow();
    expect(f.inserts).toEqual([]);
  });

  it("the created row can be undone", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    const ref = undoRefFor("upsert_product", { name: "x", price: 1 }, { id });
    expect(ref).toEqual({ table: "products", id });
    expect(isUndoRef(ref)).toBe(true);
  });
});
