// specs/bucle-visible D4, D12, S7, S8, S9: the review proposes changes that can be applied, or none.
import { describe, expect, it } from "vitest";
import {
  buildReviewInput,
  parseReview,
  REVIEW_SCHEMA,
  type CurrentValues,
  type ReviewSource,
} from "@/lib/strategy-review";
import type { Value } from "@/lib/strategy-execute";
import { PRICE_DEDUPE_PREFIX, parseStrategy } from "@/lib/strategy-suggestions";

const src = (table: string, id: string, label: string): ReviewSource => ({
  table,
  id,
  label,
  facts: {},
});
// R1 segment, R2 deal, R3 icp, R4 product (synthetic ids, no real data).
const SOURCES = [
  src("segments", "s1", "Segmento Mid-market"),
  src("deals", "d1", "Deal uno"),
  src("icp_profiles", "i1", "ICP SaaS"),
  src("products", "p1", "Producto Pro"),
];
const { refs } = buildReviewInput(SOURCES);
const current: CurrentValues = new Map<string, Record<string, Value>>([
  ["segments:s1", { win_rate_target: 25, notes: null, name: "Mid-market" }],
  ["icp_profiles:i1", { industries: "SaaS", countries: [] }],
  ["products:p1", { price: 100, active: true }],
]);
const names = ["Cliente Secreto"];

const winRate = {
  target_ref: "R1",
  table: "segments",
  op: "update",
  fields: [{ key: "win_rate_target", value: "30" }],
};
const item = (over: Record<string, unknown> = {}) => ({
  element: "segment",
  kind: "change",
  action_type: "strategy_change",
  priority: 2,
  title: "Sube el win rate objetivo de Mid-market",
  body: "Tres deals ganados de cuatro.",
  evidence_refs: ["R1", "R2"],
  invalidates_if: "Si baja.",
  missing: [],
  happened: ["Mid-market: 3 deals ganados de 4", "Ciclo estable"],
  if_accepted: "El objetivo de Mid-market pasa a 30.",
  change: winRate,
  ...over,
});
const raw = (items: unknown[]) => JSON.stringify({ suggestions: items });
const one = (over: Record<string, unknown> = {}) =>
  parseReview(raw([item(over)]), refs, names, current).suggestions[0]!;

describe("the schema asks for a structured change (D4, S8)", () => {
  it("asks for target_ref + fields[{key,value}], never a UUID or free values", () => {
    const props = (
      REVIEW_SCHEMA as unknown as {
        properties: { suggestions: { items: { properties: Record<string, unknown> } } };
      }
    ).properties.suggestions.items.properties;
    const change = JSON.stringify(props.change);
    expect(change).toContain("target_ref");
    expect(change).toContain("fields");
    expect(change).not.toContain('"id"');
    expect(change).not.toContain('"values"');
    expect(props.happened).toMatchObject({ maxItems: 3 });
    expect(props.if_accepted).toBeDefined();
  });
});

describe("parseReview with a change (D4, D6, S8)", () => {
  it("a valid change becomes the payload that applying writes, with what was there before", () => {
    const s = one();
    expect(s.strategy.change).toEqual({
      table: "segments",
      op: "update",
      id: "s1",
      values: { win_rate_target: 30 },
    });
    expect(s.strategy.why).toEqual({
      happened: ["Mid-market: 3 deals ganados de 4", "Ciclo estable"],
      if_accepted: "El objetivo de Mid-market pasa a 30.",
      before: { win_rate_target: 25 },
    });
    // The stored value survives the reader the queue uses.
    expect(parseStrategy(s.strategy)?.why?.before).toEqual({ win_rate_target: 25 });
    expect(parseStrategy(s.strategy)?.change?.values).toEqual({ win_rate_target: 30 });
  });
  it("keeps at most 3 lines of «Qué pasó» and masks names in them", () => {
    const s = one({
      happened: ["Cliente Secreto firmó", "b", "c", "d"],
      if_accepted: "Cliente Secreto entra",
    });
    expect(s.strategy.why?.happened).toEqual(["[nombre] firmó", "b", "c"]);
    expect(s.strategy.why?.if_accepted).toBe("[nombre] entra");
  });
  it.each([
    [
      "a key outside WRITABLE («primario/secundario»)",
      { ...winRate, fields: [{ key: "priority", value: "1" }] },
    ],
    ["an unknown reference", { ...winRate, target_ref: "R99" }],
    ["an update without a reference", { ...winRate, target_ref: null }],
    ["a reference to a record of another table", { ...winRate, target_ref: "R2" }],
    [
      "a value of the wrong type",
      { ...winRate, fields: [{ key: "win_rate_target", value: "treinta" }] },
    ],
    [
      "a value that carried a name",
      {
        ...winRate,
        table: "segments",
        fields: [{ key: "notes", value: "Llamar a Cliente Secreto" }],
      },
    ],
    ["no fields", { ...winRate, fields: [] }],
    [
      "the same key twice",
      {
        ...winRate,
        fields: [
          { key: "win_rate_target", value: "30" },
          { key: "win_rate_target", value: "31" },
        ],
      },
    ],
    [
      "a table that is not the element's",
      {
        ...winRate,
        table: "icp_profiles",
        target_ref: "R3",
        fields: [{ key: "industries", value: "Fintech" }],
      },
    ],
    [
      "a value equal to the current one",
      { ...winRate, fields: [{ key: "win_rate_target", value: "25" }] },
    ],
    ["a record the review did not read now", { ...winRate, target_ref: "R2", table: "deals" }],
  ])("discards %s and keeps the suggestion as today", (_label, change) => {
    const r = parseReview(
      raw([item({ change }), item({ title: "Otra", change: null })]),
      refs,
      names,
      current,
    );
    expect(r.suggestions).toHaveLength(2);
    expect(r.suggestions[0]!.strategy.change).toBeUndefined();
    expect(r.suggestions[0]!.strategy.why?.before).toBeUndefined();
  });
  it("a create has no target and «No existe» before (E6)", () => {
    const s = one({
      element: "icp",
      kind: "create",
      change: {
        target_ref: null,
        table: "icp_profiles",
        op: "create",
        fields: [
          { key: "name", value: "Fintech" },
          { key: "countries", value: "ES, PT" },
        ],
      },
    });
    expect(s.strategy.change).toEqual({
      table: "icp_profiles",
      op: "create",
      values: { name: "Fintech", countries: ["ES", "PT"] },
    });
    expect(s.strategy.why?.before).toEqual({});
  });
  it("a change of price carries the price cause, so only who sees prices reads it (S7)", () => {
    const s = one({
      element: "product_price",
      change: {
        target_ref: "R4",
        table: "products",
        op: "update",
        fields: [{ key: "price", value: "120" }],
      },
    });
    expect(s.dedupe_key.startsWith(PRICE_DEDUPE_PREFIX)).toBe(true);
    expect(s.dedupe_key).toContain(":review:");
    expect(s.detector).toBe("strategy_product_price");
  });
});

describe("the key of a proposal (D12, S9)", () => {
  it("does not depend on the title: a rejected proposal does not come back renamed (T13)", () => {
    expect(one({ title: "Otro título" }).dedupe_key).toBe(one().dedupe_key);
    expect(one().dedupe_key.startsWith("strategy_segment:review:")).toBe(true);
  });
  it("changes when the current value changes, so an applied change does not block a later one (T14)", () => {
    const after: CurrentValues = new Map([["segments:s1", { win_rate_target: 30 }]]);
    const later = parseReview(
      raw([item({ change: { ...winRate, fields: [{ key: "win_rate_target", value: "35" }] } })]),
      refs,
      names,
      after,
    ).suggestions[0]!;
    expect(later.strategy.change).toBeDefined();
    expect(later.dedupe_key).not.toBe(one().dedupe_key);
  });
  it("without a change it stays the key of today (element and title)", () => {
    const a = one({ change: null });
    const b = one({ change: null, title: "Otro título" });
    expect(a.dedupe_key).not.toBe(b.dedupe_key);
    expect(a.strategy.change).toBeUndefined();
  });
});
