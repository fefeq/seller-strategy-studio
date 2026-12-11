// Cola única (specs/cola-unica): the pure model of «what waits for a yes or a no». Fictional data.
import { describe, expect, it } from "vitest";
import {
  decisionQueue,
  emptyRows,
  pilotTotal,
  plainSummary,
  queueCount,
  type ActionRow,
  type QueueRows,
  type SuggestionRow,
} from "@/lib/decision-queue";

const ME = "u-me";
const lead = { userId: ME, roles: ["sales_leader"] };
const ae = { userId: ME, roles: ["ae"] };
const desk = { userId: ME, roles: ["deal_desk"] };
const flat = (s: string) => s.replace(/\s/g, " ");

const sug = (id: string, p: Partial<SuggestionRow> = {}): SuggestionRow => ({
  id,
  title: `Sugerencia ${id}`,
  body: "porque sí",
  priority: 2,
  link: null,
  action: null,
  created_at: "2026-12-01T10:00:00Z",
  detector: "meddpicc_gaps",
  dedupe_key: `m:${id}`,
  strategy: null,
  user_id: ME,
  ...p,
});
const act = (id: string, p: Partial<ActionRow> = {}): ActionRow => ({
  id,
  tool: "create_task",
  args: {},
  source: "agent",
  summary: `Acción ${id}`,
  conversation_id: null,
  created_at: "2026-12-01T09:00:00Z",
  ...p,
});
const step = (id: string, tool: string, account: string, p: Partial<ActionRow> = {}) =>
  act(id, {
    tool,
    source: "autopilot",
    args: { account_id: account, autopilot_key: `new-account:${account}:${tool}` },
    summary: `Piloto automático · Paso ${id} · gasta apollo · coste aprox.: sin dato`,
    ...p,
  });
const approval = {
  id: "ap1",
  kind: "discount",
  title: "Descuento del 15 %",
  evidence: "Cliente de tres años",
  created_by: "u-ana",
  created_at: "2026-12-01T08:00:00Z",
};
const change = (id: string, target_table: string | null, op = "update") => ({
  id,
  suggestion_id: "s-x",
  element: "icp",
  op,
  target_table,
  values: {},
  base: {},
  created_at: "2026-12-01T07:00:00Z",
});
const rows = (p: Partial<QueueRows>): QueueRows => ({
  ...emptyRows(),
  origins: { "s-x": { title: "Origen", status: "approved", strategy: null } },
  ...p,
});

describe("T1 · piloto: one item per account with its steps (CA1, D13)", () => {
  const data = rows({
    suggestions: [
      sug("r1", { detector: "account_researched", dedupe_key: "account_researched:acc1" }),
    ],
    actions: [step("a1", "complete_account", "acc1"), step("a2", "research_account", "acc1")],
    accountNames: { acc1: "Corvo Software" },
    costs: { complete_account: [{ currency: "USD", value: 0.12 }] },
  });
  const q = decisionQueue(data, lead);

  it("groups by account, and the account_researched pointer adds nothing", () => {
    expect(q).toHaveLength(1);
    const p = q[0]!;
    expect(p.kind).toBe("pilot");
    expect(p.key).toBe("p:acc1");
    expect(p.origin).toBe("Piloto automático");
    expect(p.title).toBe("Corvo Software: 2 pasos del piloto");
    expect(queueCount(q)).toBe(1);
    if (p.kind !== "pilot") return;
    expect(p.steps.map((s) => s.label)).toEqual(["Paso a1", "Paso a2"]);
  });

  it("each step says its cost, «sin dato» when there is none, and the total says «Al menos»", () => {
    const p = q[0]!;
    if (p.kind !== "pilot") throw new Error("not a pilot item");
    expect(p.steps.map((s) => flat(s.cost))).toEqual(["0,12 USD", "sin dato"]);
    expect(flat(p.spend.text)).toBe("0,12 USD +");
    const t = pilotTotal(p.steps);
    expect(t.label).toBe("Al menos");
    expect(flat(t.amount)).toBe("0,12 USD");
    expect(t.unknown).toBe(1);
  });

  it("never converts or adds two currencies, and says «Total» only when every step has a cost", () => {
    const two = decisionQueue(
      rows({
        actions: [step("a1", "complete_account", "acc1"), step("a2", "research_account", "acc1")],
        costs: {
          complete_account: [{ currency: "USD", value: 0.12 }],
          research_account: [{ currency: "EUR", value: 0.05 }],
        },
      }),
      lead,
    )[0]!;
    if (two.kind !== "pilot") throw new Error("not a pilot item");
    const t = pilotTotal(two.steps);
    expect(t.label).toBe("Total");
    expect(flat(t.amount)).toBe("0,05 EUR · 0,12 USD");
    expect(t.unknown).toBe(0);
  });

  it("two accounts are two items; a meeting step joins its account", () => {
    const q2 = decisionQueue(
      rows({
        actions: [
          step("a1", "complete_account", "acc1"),
          step("a2", "research_account", "acc2"),
          act("a3", {
            tool: "autopilot_prepare_meeting",
            source: "autopilot",
            args: { meeting_id: "m1", autopilot_key: "meeting:m1" },
          }),
        ],
        meetingAccounts: { m1: "acc1" },
      }),
      lead,
    );
    expect(q2.map((i) => i.key).sort()).toEqual(["p:acc1", "p:acc2"]);
  });
});

describe("T20 · origin in words and no machine text (CA2, CA10)", () => {
  it("names the three origins once", () => {
    const q = decisionQueue(
      rows({
        actions: [
          act("a1", { source: "mcp" }),
          act("a2", { source: "agent" }),
          step("a3", "research_account", "acc1"),
        ],
      }),
      lead,
    );
    expect(q.map((i) => i.origin).sort()).toEqual([
      "Agente",
      "Asistente de IA",
      "Piloto automático",
    ]);
  });
  it("strips the spend suffix and the pilot prefix from what the person reads", () => {
    expect(
      plainSummary("Piloto automático · Repasar «X» · gasta ia · coste aprox.: sin dato"),
    ).toBe("Repasar «X»");
    expect(plainSummary("Crear tarea: llamar")).toBe("Crear tarea: llamar");
  });
  it("a spending action says its cost in «Gasta»; any other says «No gasta»", () => {
    const q = decisionQueue(
      rows({
        actions: [
          act("a1", { tool: "research_account" }),
          act("a2", { tool: "create_task", created_at: "2026-12-01T08:00:00Z" }),
        ],
      }),
      lead,
    );
    expect(q.map((i) => i.spend.text)).toEqual(["sin dato", "No gasta"]);
  });
});

describe("T4 · T5 · what each role sees (CA3, CA15, S15, S21)", () => {
  const data = rows({
    suggestions: [
      sug("price", {
        detector: "strategy_product_price",
        dedupe_key: "strategy_product_price:price:p1",
      }),
      sug("other", { user_id: "u-other" }),
      sug("free", { user_id: null }),
    ],
    approvals: [approval],
    changes: [change("c1", "products"), change("c2", "icp_profiles"), change("c3", null, "manual")],
    people: { "u-ana": "Ana Ruiz" },
  });
  const keys = (who: typeof lead) =>
    decisionQueue(data, who)
      .map((i) => i.key)
      .sort();

  it("AE: no approvals, no strategy changes, no price, nobody else's", () => {
    expect(keys(ae)).toEqual(["s:free"]);
  });
  it("deal desk: approvals, products changes and prices only", () => {
    expect(keys(desk)).toEqual(["a:ap1", "c:c1", "s:free", "s:price"]);
  });
  it("leader: everything that is theirs to decide, manual changes included", () => {
    expect(keys(lead)).toEqual(["a:ap1", "c:c1", "c:c2", "c:c3", "s:free", "s:price"]);
  });
  it("names who asked for an approval", () => {
    const a = decisionQueue(data, lead).find((i) => i.kind === "approval")!;
    expect(a.origin).toBe("Aprobación · Ana R.");
  });
});

describe("T8 · order and number (CA5)", () => {
  it("most urgent first, newest first inside a priority, and the count is the list", () => {
    const q = decisionQueue(
      rows({
        suggestions: [
          sug("low", { priority: 3 }),
          sug("urgent", { priority: 1 }),
          sug("mid", { priority: 2, created_at: "2026-12-02T00:00:00Z" }),
        ],
        actions: [act("a1")],
        approvals: [approval],
        changes: [change("c1", "icp_profiles")],
      }),
      lead,
    );
    expect(q.map((i) => i.key)).toEqual(["s:urgent", "s:mid", "g:a1", "a:ap1", "s:low", "c:c1"]);
    expect(queueCount(q)).toBe(6);
  });
});
