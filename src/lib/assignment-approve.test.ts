// P-010 (specs/tanda-hallazgos): approving the account assignment asks first, with the count of what moves computed
// before applying; without confirmation nothing moves, and the count matches what the database applies.
// Fictional ids, no customer data.
import { describe, expect, it, vi } from "vitest";
import {
  approveAssignment,
  assignmentImpact,
  impactText,
  type ImpactInput,
} from "@/lib/assignment-approve";

const input: ImpactInput = {
  chosen: [
    { account_id: "a1", user_id: "u-ana" },
    { account_id: "a2", user_id: "u-ana" },
    { account_id: "a3", user_id: "u-bea" },
  ],
  accounts: [
    { id: "a1", owner_id: null },
    { id: "a2", owner_id: "u-ana" }, // already hers: does not count
    { id: "a3", owner_id: "u-carla" },
  ],
  deals: [
    { account_id: "a1", owner_id: "u-carla", stage: "demo" },
    { account_id: "a1", owner_id: null, stage: "proposal" },
    { account_id: "a1", owner_id: "u-carla", stage: "won" }, // closed: stays
    { account_id: "a2", owner_id: "u-ana", stage: "demo" }, // already hers
    { account_id: "a3", owner_id: "u-carla", stage: "discovery" },
  ],
  leads: [
    { account_id: "a1", owner_id: "u-carla", stage: "new" },
    { account_id: "a3", owner_id: "u-carla", stage: "sql" },
    { account_id: "a3", owner_id: "u-carla", stage: "disqualified" }, // closed: stays
  ],
  openDealStages: ["discovery", "qualified", "demo", "proposal", "negotiation"],
};

/** What apply_account_assignment updates (drizzle/migrations/0029): owner differs, deal stage of kind open, lead in new..sql. */
function whatTheRpcMoves(i: ImpactInput) {
  const to = new Map(i.chosen.map((c) => [c.account_id, c.user_id]));
  return {
    accounts: i.accounts.filter((a) => to.has(a.id) && a.owner_id !== to.get(a.id)).length,
    deals: i.deals.filter(
      (d) =>
        to.has(d.account_id) &&
        d.owner_id !== to.get(d.account_id) &&
        i.openDealStages.includes(d.stage),
    ).length,
    leads: i.leads.filter(
      (l) =>
        to.has(l.account_id) &&
        l.owner_id !== to.get(l.account_id) &&
        ["new", "contacted", "mql", "sql"].includes(l.stage),
    ).length,
  };
}

describe("assignmentImpact (P-010)", () => {
  it("counts what changes owner, as the RPC does", () => {
    expect(assignmentImpact(input)).toEqual({ accounts: 2, deals: 3, leads: 2 });
    expect(assignmentImpact(input)).toEqual(whatTheRpcMoves(input));
  });

  it("speaks in «tú» with the numbers", () => {
    expect(impactText({ accounts: 2, deals: 3, leads: 1 })).toBe(
      "Vas a reasignar 2 cuentas, 3 deals y 1 lead, también los que hoy lleva otra persona.",
    );
    expect(impactText({ accounts: 1, deals: 0, leads: 0 })).toBe(
      "Vas a reasignar 1 cuenta, 0 deals y 0 leads, también los que hoy lleva otra persona.",
    );
  });
});

describe("approveAssignment (P-010)", () => {
  it("without confirmation nothing moves", async () => {
    const apply = vi.fn(async () => ({ accounts: 0, deals: 0, leads: 0 }));
    const confirm = vi.fn(async (_text: string) => false);
    const r = await approveAssignment({ load: async () => input, confirm, apply });
    expect(r).toBeNull();
    expect(apply).not.toHaveBeenCalled();
    expect(confirm.mock.calls[0]?.[0]).toContain("2 cuentas, 3 deals y 2 leads");
  });

  it("asks before applying, and the count shown is what gets applied", async () => {
    const order: string[] = [];
    const confirm = vi.fn(async () => {
      order.push("confirm");
      return true;
    });
    const apply = vi.fn(async () => {
      order.push("apply");
      return whatTheRpcMoves(input);
    });
    const r = await approveAssignment({ load: async () => input, confirm, apply });
    expect(order).toEqual(["confirm", "apply"]);
    expect(r?.shown).toEqual(r?.applied);
  });

  it("if the count cannot be read, nothing moves", async () => {
    const apply = vi.fn(async () => ({ accounts: 0, deals: 0, leads: 0 }));
    const confirm = vi.fn(async () => true);
    await expect(
      approveAssignment({
        load: async () => {
          throw new Error("read failed");
        },
        confirm,
        apply,
      }),
    ).rejects.toThrow();
    expect(confirm).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
  });
});
