// Cola única: the loader runs with the browser, the session and the privileged client (mail), where no RLS applies, so every
// filter it relies on must be explicit (S8, S15, T4, T5, T9). The fake client records them. Fictional data.
import { describe, expect, it } from "vitest";
import { loadDecisionQueue } from "@/lib/decision-queue-data";
import type { Db } from "@/lib/org-data";

type Row = Record<string, unknown>;
type Q = { table: string; filters: string[]; writes: string[] };

function recorder(seed: Record<string, Row[]>, failing: string[] = []) {
  const log: Q[] = [];
  const from = (table: string) => {
    const q: Q = { table, filters: [], writes: [] };
    const tests: ((r: Row) => boolean)[] = [];
    let range: [number, number] = [0, 999];
    const api: Record<string, unknown> = {};
    const chain =
      (fn: (...a: unknown[]) => void) =>
      (...a: unknown[]) => {
        fn(...a);
        return api;
      };
    Object.assign(api, {
      select: chain(() => {}),
      order: chain(() => {}),
      limit: chain((n) => void q.filters.push(`limit:${n}`)),
      range: chain((a, b) => void (range = [a as number, b as number])),
      eq: chain((k, v) => {
        q.filters.push(`${k}=${v}`);
        tests.push((r) => r[k as string] === v);
      }),
      in: chain((k, v) => {
        q.filters.push(`${k} in`);
        tests.push((r) => (v as unknown[]).includes(r[k as string]));
      }),
      or: chain((expr) => {
        q.filters.push(`or:${expr}`);
        const me = /user_id\.eq\.([^,]+)/.exec(String(expr))?.[1];
        tests.push((r) => r.user_id == null || r.user_id === me);
      }),
      insert: chain(() => void q.writes.push("insert")),
      update: chain(() => void q.writes.push("update")),
      upsert: chain(() => void q.writes.push("upsert")),
      delete: chain(() => void q.writes.push("delete")),
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => {
        log.push(q);
        const res = failing.includes(table)
          ? { data: null, error: { message: "boom" } }
          : {
              data: (seed[table] ?? [])
                .filter((r) => tests.every((t) => t(r)))
                .slice(range[0], range[1] + 1),
              error: null,
            };
        return Promise.resolve(res).then(ok, ko);
      },
    });
    return api;
  };
  return { db: { from } as unknown as Db, log };
}

const ORG = "org-1";
const ME = "u-me";
const base = { org_id: ORG, status: "pending", created_at: "2026-12-01T00:00:00Z" };
const seed: Record<string, Row[]> = {
  suggestions: [
    {
      ...base,
      id: "s1",
      user_id: ME,
      priority: 1,
      title: "Mía",
      detector: "x",
      dedupe_key: "x:1",
      strategy: null,
    },
    {
      ...base,
      id: "s2",
      user_id: "u-other",
      priority: 1,
      title: "Ajena",
      detector: "x",
      dedupe_key: "x:2",
      strategy: null,
    },
    // The accepted suggestion the strategy changes come from.
    { ...base, id: "s9", status: "approved", user_id: null, title: "Origen", strategy: null },
  ],
  agent_pending_actions: [
    { ...base, id: "g1", user_id: ME, tool: "create_task", args: {}, source: "mcp", summary: "A" },
    {
      ...base,
      id: "g2",
      user_id: "u-other",
      tool: "create_task",
      args: {},
      source: "mcp",
      summary: "B",
    },
  ],
  approvals: [{ ...base, id: "ap1", kind: "other", title: "P", evidence: null, created_by: null }],
  strategy_changes: [
    {
      ...base,
      id: "c1",
      suggestion_id: "s9",
      element: "icp",
      op: "update",
      target_table: "icp_profiles",
      values: {},
      base: {},
    },
    {
      ...base,
      id: "c2",
      suggestion_id: "s9",
      element: "product_price",
      op: "update",
      target_table: "products",
      values: {},
      base: {},
    },
  ],
};
const keys = (q: { items: { key: string }[] }) => q.items.map((i) => i.key).sort();
const queries = (log: Q[], table: string) => log.filter((q) => q.table === table);

describe("loadDecisionQueue scopes every source explicitly", () => {
  it("leader: own or unassigned suggestions, own actions, approvals and all changes", async () => {
    const { db, log } = recorder(seed);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["sales_leader"] });
    expect(keys(q)).toEqual(["a:ap1", "c:c1", "c:c2", "g:g1", "s:s1"]);
    expect(q.failed).toEqual([]);
    for (const t of ["suggestions", "agent_pending_actions", "approvals", "strategy_changes"]) {
      const f = queries(log, t)[0]!.filters;
      expect(f).toContain(`org_id=${ORG}`);
      expect(f).toContain("status=pending");
    }
    expect(queries(log, "suggestions")[0]!.filters).toContain(
      `or:user_id.is.null,user_id.eq.${ME}`,
    );
    expect(queries(log, "agent_pending_actions")[0]!.filters).toContain(`user_id=${ME}`);
  });

  it("AE: never even asks for approvals or strategy changes", async () => {
    const { db, log } = recorder(seed);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["ae"] });
    expect(keys(q)).toEqual(["g:g1", "s:s1"]);
    expect(queries(log, "approvals")).toHaveLength(0);
    expect(queries(log, "strategy_changes")).toHaveLength(0);
  });

  it("deal desk: only the products changes, filtered in the query", async () => {
    const { db, log } = recorder(seed);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["deal_desk"] });
    expect(keys(q)).toEqual(["a:ap1", "c:c2", "g:g1", "s:s1"]);
    expect(queries(log, "strategy_changes")[0]!.filters).toContain("target_table=products");
  });

  it("reads with pages, never with a fixed limit, and writes nothing", async () => {
    const many = Array.from({ length: 1200 }, (_, n) => ({
      ...seed.approvals![0]!,
      id: `ap${String(n).padStart(4, "0")}`,
    }));
    const { db, log } = recorder({ ...seed, approvals: many });
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
    expect(q.items.filter((i) => i.kind === "approval")).toHaveLength(1200);
    for (const e of log) {
      expect(e.writes).toEqual([]);
      if (e.table !== "integration_usage")
        expect(e.filters.some((f) => f.startsWith("limit:"))).toBe(false);
    }
  });

  it("T9: a failed source is named and the others still answer", async () => {
    const { db } = recorder(seed, ["approvals"]);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
    expect(q.failed).toEqual(["approvals"]);
    expect(keys(q)).toEqual(["c:c1", "c:c2", "g:g1", "s:s1"]);
  });

  it("T9: when everything fails the list is empty and all sources are named", async () => {
    const { db } = recorder(seed, [
      "suggestions",
      "agent_pending_actions",
      "approvals",
      "strategy_changes",
    ]);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
    expect(q.items).toEqual([]);
    expect(q.failed.sort()).toEqual(["actions", "approvals", "strategy", "suggestions"]);
    expect(q.asked.sort()).toEqual(["actions", "approvals", "strategy", "suggestions"]);
  });
});

describe("D22: who proposed a strategy change", () => {
  const change = {
    ...base,
    id: "c9",
    suggestion_id: "s-acc",
    element: "icp",
    op: "manual",
    target_table: null,
  };
  const load = async (created_by: string | null, accepted: Row[]) => {
    const { db, log } = recorder({
      strategy_changes: [{ ...change, created_by }],
      suggestions: [{ ...base, id: "s-acc", status: "approved", user_id: null, title: "O" }],
      strategy_decisions: accepted,
      profiles: [{ id: "u-other", full_name: "Ana Ruiz" }],
    });
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
    return { item: q.items[0] as { proposedBy?: string | null }, log };
  };
  const accepted = (by: string) => [
    { org_id: ORG, suggestion_id: "s-acc", decision: "accepted", decided_by: by },
  ];
  it("names the person when it is not who accepted the suggestion", async () => {
    const { item, log } = await load("u-other", accepted(ME));
    expect(item.proposedBy).toBe("Ana R.");
    expect(log.find((q) => q.table === "strategy_decisions")!.filters).toContain(`org_id=${ORG}`);
  });
  it("says nothing when it is the same person", async () => {
    expect((await load("u-other", accepted("u-other"))).item.proposedBy).toBeNull();
  });
  it("nobody accepted it: names who inserted it, even without a name", async () => {
    expect((await load("u-unknown", [])).item.proposedBy).toBe("otra persona");
  });
  it("no author at all is also said (D25)", async () => {
    expect((await load(null, accepted(ME))).item.proposedBy).toBe("otra persona");
  });
  it.each(["pending", "dismissed", null])(
    "a change whose suggestion is %s is not listed (D25)",
    async (status) => {
      const { db } = recorder({
        strategy_changes: [{ ...change, created_by: ME }],
        suggestions: status
          ? [{ org_id: ORG, id: "s-acc", status, user_id: "u-nobody", title: "O" }]
          : [],
      });
      const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
      expect(q.items).toEqual([]);
      expect(q.failed).toEqual([]);
    },
  );
});

describe("D23: a stage change says which deal moves and where", () => {
  const approval = (evidence: string) => ({
    ...base,
    id: "ap9",
    kind: "stage_change",
    title: "Un título cualquiera",
    evidence,
    created_by: null,
  });
  const load = async (
    evidence: string,
    seed: Record<string, Row[]> = {},
    failing: string[] = [],
  ) => {
    const { db, log } = recorder({ approvals: [approval(evidence)], ...seed }, failing);
    const q = await loadDecisionQueue(db, { orgId: ORG, userId: ME, roles: ["owner"] });
    return { item: q.items[0] as { move?: unknown }, log };
  };
  const ok = JSON.stringify({ deal_id: "d1", stage: "won" });
  const deals = [{ org_id: ORG, id: "d1", name: "Acme · renovación" }];
  it("reads the deal and the destination stage of this company", async () => {
    const { item, log } = await load(ok, { deals });
    expect(item.move).toEqual({ dealId: "d1", deal: "Acme · renovación", stage: "Ganado" });
    for (const table of ["deals", "deal_stages"])
      expect(log.find((q) => q.table === table)!.filters).toContain(`org_id=${ORG}`);
  });
  it("a deal of another company or a stage that does not exist stays unknown", async () => {
    const other = await load(ok, { deals: [{ ...deals[0]!, org_id: "org-2" }] });
    expect(other.item.move).toMatchObject({ deal: null });
    const bad = await load(JSON.stringify({ deal_id: "d1", stage: "inventada" }), { deals });
    expect(bad.item.move).toMatchObject({ stage: null });
    const failed = await load(ok, { deals }, ["deal_stages"]);
    expect(failed.item.move).toMatchObject({ stage: null });
  });
  it("evidence that moves nothing has no move", async () => {
    expect((await load("texto libre")).item.move).toBeNull();
  });
});
