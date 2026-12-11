// P-010 (specs/tanda-hallazgos): approving the account assignment asks first, with the count of what moves computed
// before applying; without confirmation nothing moves, and the count matches what the database applies.
// Fictional ids, no customer data.
import { describe, expect, it, vi } from "vitest";
import {
  approveAssignment,
  assignmentImpact,
  impactText,
  loadImpactInput,
  type ImpactInput,
} from "@/lib/assignment-approve";
import type { Db } from "@/lib/org-data";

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

/** A client that, like PostgREST, never answers more than 1000 rows per request and honours .range(). */
function cappedDb(tables: Record<string, Record<string, unknown>[]>): Db {
  const chain = (rows: Record<string, unknown>[], from = 0, to = Infinity): object => {
    const q = {
      select: () => q,
      order: () => q,
      eq: (c: string, v: unknown) =>
        chain(
          rows.filter((r) => r[c] === v),
          from,
          to,
        ),
      in: (c: string, vs: unknown[]) =>
        chain(
          rows.filter((r) => vs.includes(r[c])),
          from,
          to,
        ),
      range: (a: number, b: number) => chain(rows, a, b),
      then: (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) =>
        Promise.resolve({
          data: rows.slice(from, Math.min(to + 1, from + 1000)),
          error: null,
        }).then(f, g),
    };
    return q;
  };
  return { from: (t: string) => chain(tables[t] ?? []) } as unknown as Db;
}

describe("loadImpactInput reads past PostgREST's 1000-row cut (P-010, ronda 2)", () => {
  it("the dialog count matches what the RPC applies with >1000 deals and leads", async () => {
    const chosen = [
      { account_id: "a1", user_id: "u-ana" },
      { account_id: "a2", user_id: "u-bea" },
    ];
    const accounts = [
      { id: "a1", owner_id: null },
      { id: "a2", owner_id: "u-carla" },
    ];
    const deals = Array.from({ length: 1500 }, (_, n) => ({
      id: `d${n}`,
      account_id: n % 2 ? "a1" : "a2",
      owner_id: n % 3 ? "u-carla" : n % 2 ? "u-ana" : "u-bea",
      stage: n % 5 ? "demo" : "won",
    }));
    const leads = Array.from({ length: 1200 }, (_, n) => ({
      id: `l${n}`,
      account_id: n % 2 ? "a1" : "a2",
      owner_id: n % 4 ? "u-carla" : null,
      stage: "new",
    }));
    const db = cappedDb({
      deal_stages: [
        { key: "demo", kind: "open" },
        { key: "won", kind: "won" },
      ],
      deals,
      leads,
    });
    const loaded = await loadImpactInput(db, chosen, accounts);
    expect(loaded.deals).toHaveLength(1500);
    expect(loaded.leads).toHaveLength(1200);
    const full: ImpactInput = { chosen, accounts, deals, leads, openDealStages: ["demo"] };
    expect(assignmentImpact(loaded)).toEqual(whatTheRpcMoves(full));
  });
});
