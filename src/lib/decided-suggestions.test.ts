// specs/sugerencias-contexto CA2 (E8): «Decididas» reads with the person's session and says only what is recorded.
import { describe, expect, it } from "vitest";
import { loadDecided } from "@/lib/decided-suggestions";
import type { Db } from "@/lib/org-data";
import { buildStrategySuggestion, PRICE_DEDUPE_PREFIX } from "@/lib/strategy-suggestions";

const built = buildStrategySuggestion({
  element: "icp",
  kind: "create",
  action_type: "strategy_change",
  cause: "c",
  priority: 2,
  title: "Crea un ICP",
  body: "t",
  evidence: [{ table: "deals", id: "d1", label: "Deal 1" }],
});

const sug = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  org_id: "o1",
  title: `T ${id}`,
  body: "Dato.",
  priority: 2,
  link: null,
  action: null,
  detector: "meddpicc_gaps",
  dedupe_key: `m:${id}`,
  strategy: null,
  user_id: null,
  status: "dismissed",
  snoozed_until: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-20T10:00:00Z",
  ...extra,
});
const strat = (id: string, extra: Record<string, unknown> = {}) =>
  sug(id, { detector: built.detector, strategy: built.strategy, ...extra });

type Row = Record<string, unknown>;
/** Applies eq / in / or like PostgREST would, so a missing filter shows up as an extra row. */
function fakeDb(tables: Record<string, Row[]>, fail: string[] = []) {
  const from = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    const p: object = new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "then")
            return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
              Promise.resolve(
                fail.includes(table)
                  ? { data: null, error: { message: "boom" } }
                  : {
                      data: (tables[table] ?? []).filter((r) => filters.every((f) => f(r))),
                      error: null,
                    },
              ).then(ok, ko);
          return (...a: unknown[]) => {
            const [col, val] = a as [string, unknown];
            if (prop === "eq") filters.push((r) => r[col] === val);
            if (prop === "in") filters.push((r) => (val as unknown[]).includes(r[col]));
            if (prop === "or") {
              const me = /user_id\.eq\.([^,]+)/.exec(col)?.[1];
              filters.push((r) => r.user_id === null || r.user_id === me);
            }
            return p;
          };
        },
      },
    );
    return p;
  };
  return { from } as unknown as Db;
}

const scope = { orgId: "o1", userId: "u1", roles: ["owner"] };

describe("what was decided (CA2)", () => {
  it("newest first; strategic with who, when and why; operational with state and date only", async () => {
    const db = fakeDb({
      suggestions: [
        sug("op", { status: "approved", updated_at: "2026-11-21T10:00:00Z" }),
        strat("st"),
        strat("nr", { status: "approved" }),
        sug("open", { status: "pending" }),
        sug("auto", { status: "resolved" }),
        sug("theirs", { user_id: "u9" }),
        sug("far", { org_id: "o2" }),
      ],
      strategy_decisions: [
        {
          org_id: "o1",
          suggestion_id: "st",
          decided_by: "u2",
          decided_at: "2026-11-22T09:00:00Z",
          reason: "No es prioridad",
        },
        {
          org_id: "o1",
          suggestion_id: "nr",
          decided_by: "u1",
          decided_at: "2026-11-01T09:00:00Z",
          reason: null,
        },
      ],
      profiles: [
        { id: "u2", full_name: "Ana Ruiz" },
        { id: "u1", full_name: "Leo Paz" },
      ],
    });
    const { rows, hiddenStrategy } = await loadDecided(db, scope);
    expect(rows.map((r) => r.id)).toEqual(["st", "op", "nr"]);
    expect(rows[0]).toMatchObject({
      state: "Descartada",
      decidedAt: "2026-11-22T09:00:00Z",
      decidedBy: "Ana Ruiz",
      reason: "No es prioridad",
      strategic: true,
    });
    expect(rows[1]).toMatchObject({
      state: "Hecha",
      strategic: false,
      decidedBy: null,
      reason: null,
    });
    expect(rows[2]).toMatchObject({ state: "Aprobada", reason: null });
    expect(hiddenStrategy).toBe(false);
  });

  it("a snooze whose date was touched afterwards says «sin dato», never a guessed one", async () => {
    const db = fakeDb({
      suggestions: [
        sug("ok", { status: "snoozed", snoozed_until: "2026-11-23T10:00:00.004Z" }),
        sug("touched", { status: "snoozed", snoozed_until: "2026-11-30T10:00:00Z" }),
      ],
    });
    const { rows } = await loadDecided(db, scope);
    const of = (id: string) => rows.find((r) => r.id === id)!;
    expect(of("ok")).toMatchObject({ state: "Más tarde", decidedAt: "2026-11-20T10:00:00Z" });
    expect(of("touched").decidedAt).toBeNull();
  });

  it("an applied strategy change reads «Aplicada»", async () => {
    const db = fakeDb({
      suggestions: [strat("st", { status: "approved" })],
      strategy_changes: [{ org_id: "o1", suggestion_id: "st", status: "applied" }],
    });
    expect((await loadDecided(db, scope)).rows[0]!.state).toBe("Aplicada");
  });

  it("what the role cannot see is left out and said so (CA-19)", async () => {
    const price = sug("price", {
      detector: "strategy_product_price",
      dedupe_key: `${PRICE_DEDUPE_PREFIX}x`,
    });
    const db = fakeDb({ suggestions: [price, sug("op")] });
    const ae = await loadDecided(db, { ...scope, roles: ["ae"] });
    expect(ae.rows.map((r) => r.id)).toEqual(["op"]);
    expect(ae.hiddenStrategy).toBe(true);
    expect((await loadDecided(db, scope)).rows).toHaveLength(2);
  });

  it("a failed read is an error, never an empty history", async () => {
    await expect(loadDecided(fakeDb({}, ["suggestions"]), scope)).rejects.toBeTruthy();
    await expect(
      loadDecided(fakeDb({ suggestions: [strat("st")] }, ["strategy_decisions"]), scope),
    ).rejects.toBeTruthy();
  });
});
