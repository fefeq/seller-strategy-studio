// specs/bucle-visible, ronda 2 del PR #230 (R10, O2, O4): small guards found by the independent review and Oli.
import { describe, expect, it } from "vitest";
import { canApplyChange, parseChange } from "@/lib/strategy-execute";
import { buildReviewInput, parseReview, type ReviewSource } from "@/lib/strategy-review";
import { needsPriceAccess, PRICE_DEDUPE_PREFIX } from "@/lib/strategy-suggestions";
import { markLine } from "@/lib/strategy-weekly";

describe("R10: a change without a date has no line", () => {
  it("never «NaN undefined»", () => {
    expect(markLine({ applied_at: null, review: true })).toBeNull();
    expect(markLine({ applied_at: "no es fecha", review: true })).toBeNull();
    expect(markLine({ applied_at: "2026-12-15T10:00:00Z", review: true })).toMatch(
      /^Cambiado el 15 dic por la revisión con IA$/,
    );
  });
});

describe("O4: the table of a change is an own key of WRITABLE", () => {
  it.each(["constructor", "__proto__", "toString", "hasOwnProperty"])(
    "parseChange refuses %s without throwing",
    (table) => {
      expect(() => parseChange({ table, op: "create", values: { name: "x" } })).not.toThrow();
      expect(parseChange({ table, op: "create", values: { name: "x" } })).toBeNull();
    },
  );
  it("a review change on «constructor» is discarded", () => {
    const src: ReviewSource[] = [{ table: "segments", id: "s1", label: "Seg", facts: {} }];
    const { refs } = buildReviewInput(src);
    const r = parseReview(
      JSON.stringify({
        suggestions: [
          {
            element: "segment",
            kind: "change",
            action_type: "strategy_change",
            priority: 2,
            title: "t",
            body: "b",
            evidence_refs: ["R1"],
            invalidates_if: "",
            missing: [],
            happened: [],
            if_accepted: null,
            change: {
              target_ref: null,
              table: "constructor",
              op: "create",
              fields: [{ key: "name", value: "x" }],
            },
          },
        ],
      }),
      refs,
      [],
      new Map(),
    );
    expect(r.suggestions[0]!.strategy.change).toBeUndefined();
    expect(canApplyChange(["owner"], "constructor" as never)).toBe(true);
  });
});

describe("O2: everything about product prices carries the price cause", () => {
  it("a commercial action about product_price without a change is still hidden from who does not see prices", () => {
    const src: ReviewSource[] = [{ table: "products", id: "p1", label: "Plan Pro", facts: {} }];
    const { refs } = buildReviewInput(src);
    const r = parseReview(
      JSON.stringify({
        suggestions: [
          {
            element: "product_price",
            kind: "change",
            action_type: "commercial_action",
            priority: 2,
            title: "Revisa el precio del plan",
            body: "b",
            evidence_refs: ["R1"],
            invalidates_if: "",
            missing: [],
            happened: [],
            if_accepted: null,
            change: null,
          },
        ],
      }),
      refs,
      [],
      new Map(),
    );
    const s = r.suggestions[0]!;
    expect(s.dedupe_key.startsWith(PRICE_DEDUPE_PREFIX)).toBe(true);
    expect(needsPriceAccess(s)).toBe(true);
  });
});
