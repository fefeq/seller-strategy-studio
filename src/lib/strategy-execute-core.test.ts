// F3: the database side with a recording fake client (CA-32, CA-33, CA-34, CA-37, CA-38, CA-39). Fictional data only.
import { describe, expect, it } from "vitest";
import {
  applyChange,
  createExperimentFromSuggestion,
  createTaskFromSuggestion,
  markDoneByHand,
  ProposalConflict,
  proposeChange,
  rejectChange,
  undoChange,
} from "./strategy-execute-core";
import { matchesOrigin } from "./strategy-execute";
import { buildStrategySuggestion } from "./strategy-suggestions";
import type { Db } from "./org-data";

type Q = {
  table: string;
  op: "select" | "insert" | "update" | "delete" | "rpc";
  payload?: Record<string, unknown>;
  filters: unknown[][];
};
type Reply = { data?: unknown; error?: { message: string } | null } | undefined;
function fakeDb(reply: (q: Q) => Reply = () => undefined) {
  const log: Q[] = [];
  const from = (table: string) => {
    const q: Q = { table, op: "select", filters: [] };
    const proxy: object = new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "then") {
            log.push(q);
            const r = reply(q) ?? {};
            return (a: (v: unknown) => unknown, b: (e: unknown) => unknown) =>
              Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(a, b);
          }
          return (...args: unknown[]) => {
            if (prop === "insert" || prop === "update" || prop === "delete") {
              q.op = prop;
              q.payload = args[0] as Record<string, unknown>;
            } else if (!["select", "single", "maybeSingle", "order", "limit"].includes(prop))
              q.filters.push([prop, ...args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  // A database function is logged as a write of its own name (create_strategy_change, migration 0122).
  const rpc = (fn: string, args: Record<string, unknown>) => {
    const q: Q = { table: fn, op: "rpc", payload: args, filters: [] };
    log.push(q);
    const r = reply(q) ?? {};
    return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
  };
  return { db: { from, rpc } as unknown as Db, log };
}
const ORG = "org-1",
  ME = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-10-27T10:00:00Z");
const writes = (log: Q[], table?: string) =>
  log.filter((q) => q.op !== "select" && (!table || q.table === table));
const payload = {
  table: "icp_profiles" as const,
  op: "update" as const,
  id: "i1",
  values: { industries: "Logística" },
};
const sug = (
  change?: typeof payload,
  action: "strategy_change" | "experiment" = "strategy_change",
) => ({
  id: "s1",
  status: "approved",
  created_at: "2026-10-20T10:00:00Z",
  strategy: buildStrategySuggestion({
    element: "icp",
    kind: "change",
    action_type: action,
    cause: "x",
    priority: 2,
    title: "t",
    body: "b",
    evidence: [{ table: "deals", id: "d1", label: "D" }],
    ...(change ? { change } : {}),
  }).strategy,
});
const change = (o: Record<string, unknown> = {}) => ({
  id: "c1",
  suggestion_id: "s1",
  element: "icp",
  op: "update",
  target_table: "icp_profiles",
  target_id: "i1",
  values: { industries: "Logística" },
  base: { industries: "Salud" },
  previous: null,
  status: "pending",
  applied_at: null,
  undo_until: null,
  ...o,
});
const target = (industries: string, marks: unknown = {}) => ({ industries, field_sources: marks });
const auto = { industries: { source: "apollo", at: "2026-09-01T00:00:00Z" } };
const person = {
  industries: { source: "persona", kind: "persona", confirmed: true, at: "2026-09-01T00:00:00Z" },
};
const ctx = (db: Db, roles = ["sales_leader"]) => ({ db, orgId: ORG, userId: ME, roles });
const byTable = (map: Record<string, Reply | ((q: Q) => Reply)>) => (q: Q) => {
  // Every change comes from a suggestion: applying and undoing check it against that origin (specs/cola-unica D22).
  const all: typeof map = { "suggestions:select": { data: sug(payload) }, ...map };
  const r = all[`${q.table}:${q.op}`] ?? all[q.table];
  return typeof r === "function" ? r(q) : r;
};

describe("CA-32 / CA-37: accepting saves a pending proposal, linked to the suggestion, and never writes the target", () => {
  it("update proposal: reads the current value, inserts it pending with the base, links it, changes nothing else", async () => {
    const { db, log } = fakeDb(
      byTable({
        "icp_profiles:select": { data: target("Salud", auto) },
        "strategy_changes:select": { data: null },
        "create_strategy_change:rpc": { data: "c1" },
      }),
    );
    expect(await proposeChange(ctx(db), sug(payload))).toBe("c1");
    expect(writes(log).map((q) => `${q.table}:${q.op}`)).toEqual([
      "create_strategy_change:rpc",
      "strategy_links:insert",
    ]);
    // The element and the status are not sent: the database takes the first from the suggestion and always writes pending.
    expect(writes(log, "create_strategy_change")[0]!.payload).toEqual({
      p_org_id: ORG,
      p_suggestion_id: "s1",
      p_op: "update",
      p_target_table: "icp_profiles",
      p_target_id: "i1",
      p_values: { industries: "Logística" },
      p_base: { industries: "Salud" },
      p_by: ME,
    });
    expect(writes(log, "strategy_links")[0]!.payload).toEqual({
      org_id: ORG,
      suggestion_id: "s1",
      kind: "change",
      ref_id: "c1",
    });
  });
  it("without a payload it is a manual proposal; twice for the same suggestion creates one", async () => {
    const a = fakeDb(
      byTable({
        "strategy_changes:select": { data: null },
        "create_strategy_change:rpc": { data: "c2" },
      }),
    );
    await proposeChange(ctx(a.db), sug());
    expect(writes(a.log, "create_strategy_change")[0]!.payload).toMatchObject({
      p_op: "manual",
      p_target_table: null,
      p_values: {},
    });
    const stored = {
      id: "c2",
      element: "icp",
      op: "manual",
      target_table: null,
      target_id: null,
      values: {},
      status: "pending",
    };
    const b = fakeDb(byTable({ "strategy_changes:select": { data: [stored] } }));
    expect(await proposeChange(ctx(b.db), sug())).toBe("c2");
    expect(writes(b.log)).toEqual([]);
  });
  it("only «cambio de estrategia» suggestions propose changes", async () => {
    const { db, log } = fakeDb();
    expect(await proposeChange(ctx(db), sug(undefined, "experiment"))).toBeNull();
    expect(log).toEqual([]);
  });
});

describe("CA-33 / CA-39: only an explicit confirmation writes, with the origin and an undo window", () => {
  it("applies: claims the proposal pending→applied, then writes values and field_sources with the origin", async () => {
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": { data: change() },
        "icp_profiles:select": { data: target("Salud", auto) },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:update": { data: [{ id: "i1" }] },
      }),
    );
    const r = await applyChange(ctx(db), "c1", { now: NOW });
    expect(r.ok).toBe(true);
    const claim = writes(log, "strategy_changes")[0]!;
    expect(claim.payload).toMatchObject({
      status: "applied",
      undo_until: "2026-10-28T10:00:00.000Z",
      decided_by: ME,
    });
    expect(claim.filters).toContainEqual(["eq", "status", "pending"]);
    const w = writes(log, "icp_profiles")[0]!;
    expect(w.payload).toMatchObject({
      industries: "Logística",
      field_sources: { industries: { source: "strategic_review" } },
    });
    expect(w.filters).toContainEqual(["eq", "org_id", ORG]);
  });
  it("if the write fails the proposal goes back to pending and the person is told nothing changed", async () => {
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": { data: change() },
        "icp_profiles:select": { data: target("Salud", auto) },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:update": { error: { message: "rls" } },
      }),
    );
    const r = await applyChange(ctx(db), "c1", { now: NOW });
    expect(r).toMatchObject({ ok: false, code: "write" });
    expect(writes(log, "strategy_changes").pop()!.payload).toMatchObject({
      status: "pending",
      undo_until: null,
    });
  });
  it("another process already moved it: nothing is written", async () => {
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": { data: change() },
        "icp_profiles:select": { data: target("Salud", auto) },
        "strategy_changes:update": { data: [] },
      }),
    );
    expect(await applyChange(ctx(db), "c1", { now: NOW })).toMatchObject({
      ok: false,
      code: "status",
    });
    expect(writes(log, "icp_profiles")).toEqual([]);
  });
  it("rejecting and marking by hand never touch the target table", async () => {
    const a = fakeDb(
      byTable({
        "strategy_changes:select": { data: change() },
        "strategy_changes:update": { data: [{ id: "c1" }] },
      }),
    );
    expect((await rejectChange(ctx(a.db), "c1", NOW)).ok).toBe(true);
    expect(writes(a.log, "icp_profiles")).toEqual([]);
    const b = fakeDb(
      byTable({
        "strategy_changes:select": {
          data: change({ op: "manual", target_table: null, target_id: null }),
        },
        "strategy_changes:update": { data: [{ id: "c1" }] },
      }),
    );
    expect((await markDoneByHand(ctx(b.db), "c1", NOW)).ok).toBe(true);
    expect(writes(b.log).every((q) => q.table === "strategy_changes")).toBe(true);
  });
  it("creating a record: inserts with org_id and the origin, then keeps its id for undo", async () => {
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": { data: change({ op: "create", target_id: null, base: {} }) },
        "suggestions:select": {
          data: sug({ table: "icp_profiles", op: "create", values: payload.values } as never),
        },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:insert": { data: { id: "new-1" } },
      }),
    );
    expect((await applyChange(ctx(db), "c1", { now: NOW })).ok).toBe(true);
    expect(writes(log, "icp_profiles")[0]).toMatchObject({
      op: "insert",
      payload: { org_id: ORG, industries: "Logística" },
    });
    expect(writes(log, "strategy_changes").pop()!.payload).toEqual({ target_id: "new-1" });
  });
  it("undo within the window writes the previous value back", async () => {
    const applied = change({
      status: "applied",
      previous: { values: { industries: "Salud" }, sources: auto },
      applied_at: "2026-10-27T10:00:00.000Z",
      undo_until: "2026-10-28T10:00:00.000Z",
    });
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": { data: applied },
        "icp_profiles:select": {
          data: target("Logística", { industries: { source: "strategic_review", at: "t" } }),
        },
        "icp_profiles:update": { data: [{ id: "i1" }] },
        "strategy_changes:update": { data: [{ id: "c1" }] },
      }),
    );
    expect((await undoChange(ctx(db), "c1", NOW)).ok).toBe(true);
    expect(writes(log, "icp_profiles")[0]!.payload).toMatchObject({
      industries: "Salud",
      field_sources: {},
    });
    expect(writes(log, "strategy_changes")[0]!.payload).toMatchObject({ status: "undone" });
  });
});

describe("CA-34: a person's value is not replaced without their explicit confirmation", () => {
  const setup = () =>
    fakeDb(
      byTable({
        "strategy_changes:select": { data: change() },
        "icp_profiles:select": { data: target("Salud", person) },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:update": { data: [{ id: "i1" }] },
      }),
    );
  it("without the confirmation: pending, nothing written", async () => {
    const { db, log } = setup();
    expect(await applyChange(ctx(db), "c1", { now: NOW })).toMatchObject({
      ok: false,
      code: "needs_confirmation",
      fields: ["industries"],
    });
    expect(writes(log)).toEqual([]);
  });
  it("with it: applied", async () =>
    expect((await applyChange(ctx(setup().db), "c1", { now: NOW, overwrite: true })).ok).toBe(
      true,
    ));
});

describe("CA-38: a role that cannot apply sees the proposal and nothing is written", () => {
  it("apply, reject and undo are refused for an AE", async () => {
    const { db, log } = fakeDb(
      byTable({
        "strategy_changes:select": {
          data: change({
            status: "applied",
            previous: { values: {}, sources: {} },
            applied_at: "2026-10-27T10:00:00.000Z",
            undo_until: "2026-10-28T10:00:00.000Z",
          }),
        },
        "icp_profiles:select": { data: target("Logística") },
      }),
    );
    expect(await applyChange(ctx(db, ["ae"]), "c1", { now: NOW })).toMatchObject({ ok: false });
    expect(await rejectChange(ctx(db, ["ae"]), "c1", NOW)).toMatchObject({
      ok: false,
      code: "role",
    });
    expect(await undoChange(ctx(db, ["ae"]), "c1", NOW)).toMatchObject({ ok: false });
    expect(writes(log)).toEqual([]);
  });
});

describe("CA-35 / CA-36 / CA-37: experiment and task come from the edited draft and are linked to the suggestion", () => {
  it("experiment: starts as idea, needs the metric, links", async () => {
    const { db, log } = fakeDb(byTable({ gtm_experiments: { data: { id: "e1" } } }));
    await expect(
      createExperimentFromSuggestion(ctx(db), "s1", {
        title: "t",
        hypothesis: "h",
        metric: "",
        review_on: "2026-11-10",
      }),
    ).rejects.toThrow(/métrica/);
    expect(writes(log)).toEqual([]);
    expect(
      await createExperimentFromSuggestion(ctx(db), "s1", {
        title: "t",
        hypothesis: "h",
        metric: "respuesta",
        review_on: "2026-11-10",
      }),
    ).toBe("e1");
    expect(writes(log, "gtm_experiments")[0]!.payload).toMatchObject({
      org_id: ORG,
      status: "idea",
      metric: "respuesta",
      review_on: "2026-11-10",
    });
    expect(writes(log, "strategy_links")[0]!.payload).toEqual({
      org_id: ORG,
      suggestion_id: "s1",
      kind: "experiment",
      ref_id: "e1",
    });
  });
  it("task: owner, date and deal as edited, source «strategy», linked", async () => {
    const { db, log } = fakeDb(byTable({ tasks: { data: { id: "t1" } } }));
    await createTaskFromSuggestion(ctx(db), "s1", {
      title: "Revisar etapa",
      owner_id: ME,
      due_date: "2026-10-30",
      deal_id: "d9",
    });
    expect(writes(log, "tasks")[0]!.payload).toEqual({
      org_id: ORG,
      title: "Revisar etapa",
      owner_id: ME,
      due_date: "2026-10-30",
      deal_id: "d9",
      source: "strategy",
    });
    expect(writes(log, "strategy_links")[0]!.payload).toEqual({
      org_id: ORG,
      suggestion_id: "s1",
      kind: "task",
      ref_id: "t1",
    });
  });
});

describe("CA-39: nothing is sent to anyone", () => {
  it("the execution modules never call a messaging or network API", async () => {
    const fs = await import("node:fs");
    for (const f of ["strategy-execute.ts", "strategy-execute-core.ts"])
      expect(fs.readFileSync(`src/lib/${f}`, "utf8")).not.toMatch(
        /fetch\(|telegram|resend|sendEmail|ai-gateway/i,
      );
  });
});

describe("specs/cola-unica D22: a change only writes what its suggestion said", () => {
  const attempt = async (
    stored: Record<string, unknown>,
    origin: unknown = { data: sug(payload) },
  ) => {
    const f = fakeDb(
      byTable({
        "strategy_changes:select": { data: change(stored) },
        "suggestions:select": origin as Reply,
        "icp_profiles:select": { data: target("Salud", auto) },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:update": { data: [{ id: "i1" }] },
        "icp_profiles:insert": { data: { id: "new-1" } },
      }),
    );
    return { r: await applyChange(ctx(f.db), "c1", { now: NOW, overwrite: true }), log: f.log };
  };
  it.each([
    ["another value", { values: { industries: "Banca" } }],
    ["an extra field", { values: { industries: "Logística", anti_icp: "x" } }],
    ["another record", { target_id: "i2" }],
    ["another table", { target_table: "segments" }],
    ["another element", { element: "segment" }],
    ["a create instead of an update", { op: "create", target_id: null }],
  ])("refuses %s and writes nothing", async (_name, stored) => {
    const { r, log } = await attempt(stored);
    expect(r).toMatchObject({ ok: false, code: "origin" });
    expect(writes(log)).toEqual([]);
  });
  it.each([
    ["the suggestion cannot be read", { data: null }],
    ["the suggestion carried no value to write", { data: sug() }],
    ["the suggestion was not a strategy change", { data: sug(payload, "experiment") }],
  ])("refuses when %s", async (_name, origin) => {
    const { r, log } = await attempt({}, origin);
    expect(r).toMatchObject({ ok: false, code: "origin" });
    expect(writes(log)).toEqual([]);
  });
  it("a role that may not apply is told so before anything about the origin", async () => {
    const f = fakeDb(byTable({ "strategy_changes:select": { data: change({ target_id: "i2" }) } }));
    expect(await applyChange(ctx(f.db, ["ae"]), "c1", { now: NOW })).toMatchObject({
      code: "role",
    });
  });
  const applied = (over: Record<string, unknown>) =>
    change({
      status: "applied",
      previous: { values: { industries: "Salud" }, sources: {} },
      applied_at: "2026-10-27T10:00:00.000Z",
      undo_until: "2026-10-28T10:00:00.000Z",
      ...over,
    });
  const undo = async (stored: Record<string, unknown>) => {
    const f = fakeDb(
      byTable({
        "strategy_changes:select": { data: applied(stored) },
        "icp_profiles:select": { data: target("Logística") },
        "icp_profiles:update": { data: [{ id: "i1" }] },
        "strategy_changes:update": { data: [{ id: "c1" }] },
      }),
    );
    return { r: await undoChange(ctx(f.db), "c1", NOW), log: f.log };
  };
  it("undo refuses a row that does not match its suggestion", async () => {
    const { r, log } = await undo({ target_id: "i2" });
    expect(r).toMatchObject({ ok: false });
    expect(writes(log)).toEqual([]);
  });
  it("undo restores only the fields the change wrote", async () => {
    const { log } = await undo({
      previous: { values: { industries: "Salud", anti_icp: "inyectado" }, sources: {} },
    });
    expect(writes(log, "icp_profiles")[0]!.payload).not.toHaveProperty("anti_icp");
  });
});

describe("specs/cola-unica D25: a row that claims to be applied is not believed", () => {
  const applied = (over: Record<string, unknown> = {}) =>
    change({
      status: "applied",
      previous: { values: { industries: "Salud" }, sources: {} },
      applied_at: "2026-10-27T09:00:00.000Z",
      undo_until: "2026-10-28T09:00:00.000Z",
      ...over,
    });
  const undo = async (
    stored: Record<string, unknown>,
    row: Record<string, unknown> = target("Logística"),
    origin: Record<string, unknown> = sug(payload),
  ) => {
    const f = fakeDb(
      byTable({
        "strategy_changes:select": { data: stored },
        "suggestions:select": { data: origin },
        "icp_profiles:select": { data: row },
        "icp_profiles:update": { data: [{ id: "i1" }] },
        "icp_profiles:delete": { data: [{ id: "i1" }] },
        "strategy_changes:update": { data: [{ id: "c1" }] },
      }),
    );
    return { r: await undoChange(ctx(f.db), "c1", NOW), log: f.log };
  };

  it.each(["pending", "dismissed", "snoozed"])(
    "a suggestion that is «%s» is no origin: neither apply nor undo",
    async (status) => {
      const origin = { ...sug(payload), status };
      const u = await undo(applied(), target("Logística"), origin);
      expect(u.r).toMatchObject({ ok: false });
      expect(writes(u.log)).toEqual([]);
      const f = fakeDb(
        byTable({
          "strategy_changes:select": { data: change() },
          "suggestions:select": { data: origin },
          "icp_profiles:select": { data: target("Salud", auto) },
        }),
      );
      expect(await applyChange(ctx(f.db), "c1", { now: NOW })).toMatchObject({ code: "origin" });
      expect(writes(f.log)).toEqual([]);
    },
  );

  it("a forged edit whose «previous» is not what it was proposed over is refused", async () => {
    const { r, log } = await undo(
      applied({ previous: { values: { industries: "inventado" }, sources: {} } }),
    );
    expect(r).toMatchObject({ ok: false });
    expect(writes(log)).toEqual([]);
  });

  const created = { table: "icp_profiles", op: "create", values: payload.values } as never;
  const fakeCreate = (over: Record<string, unknown> = {}) =>
    applied({
      op: "create",
      base: {},
      previous: { values: { industries: null }, sources: {} },
      ...over,
    });
  const record = (created_at: string) => ({ ...target("Logística"), created_at });

  it.each([
    ["it existed before the change was applied", "2026-10-26T10:00:00Z", {}],
    [
      "it is older than the suggestion, whatever «applied_at» says",
      "2026-10-01T10:00:00Z",
      { applied_at: "2026-09-01T00:00:00.000Z" },
    ],
    ["there is no «applied_at»", "2026-10-27T09:00:01Z", { applied_at: null }],
  ])("a forged create never deletes a record when %s", async (_n, at, over) => {
    const { r, log } = await undo(fakeCreate(over), record(at), sug(created));
    expect(r).toMatchObject({ ok: false });
    expect(writes(log)).toEqual([]);
  });

  it("a real create is deleted: the record was born with the change", async () => {
    const { r, log } = await undo(fakeCreate(), record("2026-10-27T09:00:00.400Z"), sug(created));
    expect(r).toMatchObject({ ok: true });
    expect(writes(log, "icp_profiles")[0]!.op).toBe("delete");
  });

  it.each([
    ["it was applied in the future", { applied_at: "2026-10-27T10:05:00.000Z" }],
    ["the window is longer than 24 hours", { undo_until: "2026-11-27T09:00:00.000Z" }],
    [
      "24 hours passed since it was applied",
      { applied_at: "2026-10-26T09:00:00.000Z", undo_until: "2026-10-28T09:00:00.000Z" },
    ],
    ["it does not say when it was applied", { applied_at: null }],
  ])("the undo window is not taken from the row when %s", async (_n, over) => {
    const { r, log } = await undo(applied(over));
    expect(r).toMatchObject({ ok: false });
    expect(writes(log)).toEqual([]);
  });

  it("a real create keeps the database's clock, so a fast app clock does not block its undo", async () => {
    const dbNow = "2026-10-27T09:50:00.000Z"; // the app runs ten minutes ahead
    const f = fakeDb(
      byTable({
        "strategy_changes:select": { data: change({ op: "create", target_id: null, base: {} }) },
        "suggestions:select": { data: sug(created) },
        "strategy_changes:update": { data: [{ id: "c1" }] },
        "icp_profiles:insert": { data: { id: "new-1", created_at: dbNow } },
      }),
    );
    expect((await applyChange(ctx(f.db), "c1", { now: NOW })).ok).toBe(true);
    expect(writes(f.log, "strategy_changes").pop()!.payload).toEqual({
      target_id: "new-1",
      applied_at: dbNow,
      undo_until: "2026-10-28T09:50:00.000Z",
    });
  });

  it.each([
    ["an automatic mark", auto.industries],
    ["a person wrote it", person.industries],
    ["a person confirmed it", { source: "apollo", at: "t", confirmed: true }],
  ])("undo gives no mark back, whatever the row says: %s", async (_n, mark) => {
    const { log } = await undo(
      applied({ previous: { values: { industries: "Salud" }, sources: { industries: mark } } }),
      target("Logística", { industries: { source: "strategic_review", at: "t" } }),
    );
    expect(writes(log, "icp_profiles")[0]!.payload).toMatchObject({ industries: "Salud" });
    expect(writes(log, "icp_profiles")[0]!.payload!.field_sources).toEqual({});
  });
});

describe("specs/cola-unica D25: an old proposal that cannot be trusted is said, not reused", () => {
  const stored = (over: Record<string, unknown> = {}) => ({
    id: "c1",
    element: "icp",
    op: "update",
    target_table: "icp_profiles",
    target_id: "i1",
    values: { industries: "Logística" },
    status: "pending",
    ...over,
  });
  const propose = async (rows: unknown[]) => {
    const f = fakeDb(byTable({ "strategy_changes:select": { data: rows } }));
    return { run: () => proposeChange(ctx(f.db), sug(payload)), log: f.log };
  };
  it.each([
    ["another value", { values: { industries: "Banca" } }],
    ["another record", { target_id: "i2" }],
    ["already decided", { status: "applied" }],
  ])("%s: warns and writes nothing", async (_n, over) => {
    const { run, log } = await propose([stored(over)]);
    await expect(run()).rejects.toBeInstanceOf(ProposalConflict);
    // D25: the way out is by hand until the permissions migration (O-012).
    await expect(run()).rejects.toThrow(/aplícalo a mano/);
    expect(writes(log)).toEqual([]);
  });
  it("a good pending one among forged ones is the one returned", async () => {
    const { run } = await propose([stored({ id: "mala", target_id: "i2" }), stored()]);
    expect(await run()).toBe("c1");
  });
});

describe("specs/cola-unica D25: the origin is compared by content, not by key order", () => {
  it("the same object written in another order matches", () => {
    const meta = {
      element: "icp",
      action_type: "strategy_change",
      change: { table: "icp_profiles", op: "update", id: "i1", values: { v: { a: 1, b: 2 } } },
    } as unknown as Parameters<typeof matchesOrigin>[1];
    const row = { ...change(), values: { v: { b: 2, a: 1 } } };
    expect(matchesOrigin(row, meta)).toBe(true);
    expect(matchesOrigin({ ...row, values: { v: { b: 2, a: 3 } } }, meta)).toBe(false);
  });
});
