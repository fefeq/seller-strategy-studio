// T3 (specs/cola-unica, S6): the queue decides approvals with the core of decide_approval, never with a browser update:
// claim first, the deal moves once, and a role that may not decide is refused. Fictional data.
import { describe, expect, it } from "vitest";
import { decideApprovalCore } from "@/lib/approvals.functions";
import type { ToolCtx } from "@/lib/agent/tools";
import { fakeDb } from "@/test/fake-db";

const AP = "00000000-0000-4000-8000-000000000005";
const DEAL = "00000000-0000-4000-8000-000000000001";
const ORG = "org-1";

const setup = (roles: string[]) => {
  const db = fakeDb({
    approvals: [
      {
        id: AP,
        org_id: ORG,
        kind: "stage_change",
        title: "Marcar como Ganado: Acme",
        status: "pending",
        evidence: JSON.stringify({ deal_id: DEAL, stage: "won" }),
      },
    ],
    deals: [{ id: DEAL, org_id: ORG, stage: "negotiation", probability: 70 }],
  });
  const ctx: ToolCtx = { db: db.db, orgId: ORG, userId: "u1", roles, currency: "EUR" };
  return { ...db, ctx };
};
const moves = (log: { table: string; op: string }[]) =>
  log.filter((q) => q.table === "deals" && q.op === "update");

describe("decideApprovalCore", () => {
  it.each(["owner", "sales_leader", "deal_desk"])("%s applies and the deal moves", async (role) => {
    const { ctx, tables, log } = setup([role]);
    const r = await decideApprovalCore(ctx, AP, "apply");
    expect(r.estado).toBe("applied");
    expect(tables.approvals![0]!.status).toBe("applied");
    expect(tables.deals![0]!.stage).toBe("won");
    const claim = log.findIndex((q) => q.table === "approvals" && q.op === "update");
    expect(claim).toBeLessThan(log.findIndex((q) => q.table === "deals" && q.op === "update"));
  });

  it("two decisions at once move the deal only once", async () => {
    const { ctx, log } = setup(["owner"]);
    const both = await Promise.all([
      decideApprovalCore(ctx, AP, "apply"),
      decideApprovalCore(ctx, AP, "apply"),
    ]);
    expect(moves(log)).toHaveLength(1);
    expect(both.map((r) => r.mensaje)).toContain("Esa aprobación ya estaba decidida.");
  });

  it("an AE is refused and nothing is written", async () => {
    const { ctx, log } = setup(["ae"]);
    await expect(decideApprovalCore(ctx, AP, "apply")).rejects.toThrow(
      "Tu rol no permite esta acción",
    );
    expect(log.filter((q) => q.op !== "select")).toEqual([]);
  });

  it("skip decides without moving the deal", async () => {
    const { ctx, tables, log } = setup(["deal_desk"]);
    const r = await decideApprovalCore(ctx, AP, "skip");
    expect(r.estado).toBe("skipped");
    expect(tables.approvals![0]!.status).toBe("skipped");
    expect(moves(log)).toHaveLength(0);
  });

  // D23: the server moves a deal only when the screen could say which one and where.
  it.each([
    ["a deal id in a list", { deal_id: [DEAL], stage: "won" }],
    ["a stage in a list", { deal_id: DEAL, stage: ["won"] }],
  ])("evidence the screen reads as «no deal» moves nothing: %s", async (_, evidence) => {
    const { ctx, tables, log } = setup(["owner"]);
    tables.approvals![0]!.evidence = JSON.stringify(evidence);
    await decideApprovalCore(ctx, AP, "apply");
    expect(moves(log)).toHaveLength(0);
  });
});
