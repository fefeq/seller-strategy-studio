// specs/onboarding-v2 · CA4, CA5, CA13, D9, D15, D20 · T11, T12, T14, T15: the points of the review and what each
// one still needs before it can be saved.
import { describe, expect, it } from "vitest";
import { itemDetail, proposalItems, type SetupProposal } from "@/lib/setup-extraction";
import { fillItem, parseAmount, reviewItems } from "@/lib/review-items";

const base: SetupProposal = {
  summary: "s",
  currency: null,
  positioning: {},
  segments: [],
  icps: [],
  pillars: [],
  target_accounts: [],
  questions: [],
};
const seg = (name: string, win: number | null) => ({
  name,
  acv_min: null,
  acv_max: null,
  motion: "inside",
  win_rate_target: win,
  ae_quota: null,
});
const product = (name: string, price: number | null, billing: "monthly" | null = null) => ({
  name,
  description: null,
  price,
  billing,
  source: price ? "Web · precios" : null,
});
const none = { segments: [], hasMyQuota: true, productNames: [] };
const build = (p: Partial<SetupProposal>, ctx: Partial<Parameters<typeof reviewItems>[1]> = {}) => {
  const c = { ...none, ...ctx };
  return reviewItems(proposalItems({ ...base, ...p }, c.segments, "EUR"), c);
};

describe("products (D9)", () => {
  it("become points of the Productos group with the price and its source", () => {
    const [it0] = build({ products: [product("Plan Pro", 49, "monthly")] });
    expect(it0).toMatchObject({
      group: "Productos",
      tool: "upsert_product",
      label: "Plan Pro",
      source: "Web · precios",
      args: { name: "Plan Pro", price: 49, billing: "monthly" },
    });
    expect(it0!.needs).toBeUndefined();
  });

  it("without a price (or with a filler 0) the price is asked and nothing is sent until it is written", () => {
    for (const price of [null, 0]) {
      const [it0] = build({ products: [product("Plan Equipo", price)] });
      expect(it0!.args).not.toHaveProperty("price");
      expect(it0!.needs).toBe("price");
      expect(fillItem(it0!, {})).toBeNull();
      expect(fillItem(it0!, { value: "99" })).toBeNull(); // the period is unknown: never assumed
      expect(fillItem(it0!, { value: "99", billing: "annual" })).toMatchObject({
        args: { name: "Plan Equipo", price: 99, billing: "annual" },
      });
    }
  });

  it("F-010 (specs/uat-fede-1): a price of 0 typed or edited by the person is a free plan; empty stays «sin dato»", () => {
    const [asked] = build({ products: [product("Plan Gratis", null, "monthly")] });
    expect(fillItem(asked!, {})).toBeNull();
    expect(fillItem(asked!, { value: "  " })).toBeNull();
    expect(fillItem(asked!, { value: "0", billing: "monthly" })).toMatchObject({
      args: { name: "Plan Gratis", price: 0, billing: "monthly" },
    });
    const [read] = build({ products: [product("Plan Pro", 49, "monthly")] });
    expect(fillItem({ ...read!, args: { ...read!.args, price: 0 } }, {})).toMatchObject({
      args: { price: 0 },
    });
    expect(fillItem({ ...read!, args: { ...read!.args, price: -1 } }, {})).toBeNull();
  });

  it("T12: a name already in Productos (any case or spacing) is marked and never sent", () => {
    const [it0] = build(
      { products: [product("  plan PRO ", 49, "monthly")] },
      { productNames: ["Plan Pro"] },
    );
    expect(it0!.exists).toBe(true);
    expect(fillItem(it0!, {})).toBeNull();
  });
});

describe("D15: the quota and the win rate are asked inside the review", () => {
  it("without a quota in the reading nor in the database, Objetivos asks for it", () => {
    const [q] = build({}, { hasMyQuota: false });
    expect(q).toMatchObject({ group: "Cuota", tool: "set_quota", needs: "quota", args: {} });
    expect(fillItem(q!, {})).toBeNull();
    expect(fillItem(q!, { value: "0" })).toBeNull();
    // S12: no user_id and no period, so it lands on whoever approves, in the current quarter.
    expect(fillItem(q!, { value: "100.000" })!.args).toEqual({ amount: 100000 });
  });

  it("with a quota already saved, or one in the reading, nothing extra is asked", () => {
    expect(build({}, { hasMyQuota: true })).toEqual([]);
    const items = build({ quarter_quota: 5000 }, { hasMyQuota: false });
    expect(items).toHaveLength(1);
    expect(items[0]!.needs).toBeUndefined();
  });

  it("T15: a proposed segment without win rate asks it, between more than 0 and 100", () => {
    const [s] = build({ segments: [seg("SMB", null)] });
    expect(s!.needs).toBe("win_rate");
    for (const bad of ["0", "101", "", "abc", "-5"])
      expect(fillItem(s!, { value: bad })).toBeNull();
    expect(fillItem(s!, { value: "25" })!.args).toMatchObject({ win_rate_target: 25 });
    expect(fillItem(s!, { value: "22,5" })!.args).toMatchObject({ win_rate_target: 22.5 });
  });

  it("an existing segment without win rate asks only that field, with its id", () => {
    const existing = { id: "s1", name: "Enterprise", win_rate_target: null };
    const [s] = build({}, { segments: [existing] });
    expect(s!.needs).toBe("win_rate");
    expect(fillItem(s!, { value: "20" })!.args).toEqual({
      segment_id: "s1",
      name: "Enterprise",
      win_rate_target: 20,
    });
    expect(build({}, { segments: [{ ...existing, win_rate_target: 30 }] })).toEqual([]);
  });

  it("a proposed segment that already has a win rate in the database does not ask again", () => {
    const [s] = build(
      { segments: [seg("SMB", null)] },
      { segments: [{ id: "s1", name: "smb", win_rate_target: 30 }] },
    );
    expect(s!.needs).toBeUndefined();
  });
});

describe("parseAmount", () => {
  it("reads es-ES thousands and decimals", () => {
    expect(parseAmount("100.000")).toBe(100000);
    expect(parseAmount("1.250,50")).toBe(1250.5);
    expect(parseAmount(" 49 ")).toBe(49);
    expect(parseAmount("22.5")).toBe(22.5);
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("12a")).toBeNull();
    expect(parseAmount("-3")).toBeNull();
  });
});

describe("CA4: never «?» in a summary", () => {
  it("says «sin dato» for a missing figure", () => {
    const text = itemDetail("upsert_segment", { name: "SMB" })!;
    expect(text).not.toContain("?");
    expect(text).toContain("sin dato");
  });
});

describe("F-009 (b, c): the positioning point (specs/uat-fede-1)", () => {
  it("keeps one field per idea and reads one «Campo: valor» per line", () => {
    const [pos] = build({
      positioning: {
        best_customers: "Clínicas pequeñas",
        target_customer: "clínicas con agenda llena",
        differentiation: "Recordatorios",
        differentiator: "recordamos cada cita por WhatsApp (hipótesis)",
        one_liner: "Agenda online para clínicas",
        category: "software de agenda",
        trend: null,
      },
    });
    expect(pos!.args.fields).toEqual({
      target_customer: "clínicas con agenda llena",
      differentiator: "recordamos cada cita por WhatsApp (hipótesis)",
      one_liner: "Agenda online para clínicas",
      category: "software de agenda",
    });
    expect(itemDetail("update_positioning", pos!.args)!.split("\n")).toEqual([
      "Cliente objetivo: clínicas con agenda llena",
      "Categoría: software de agenda",
      "Diferenciador: recordamos cada cita por WhatsApp (hipótesis)",
      "Frase de una línea: Agenda online para clínicas",
    ]);
  });

  it("a field without its pair stays", () => {
    const [pos] = build({ positioning: { best_customers: "Clínicas pequeñas" } });
    expect(pos!.args.fields).toEqual({ best_customers: "Clínicas pequeñas" });
  });
});
