// specs/tanda-flujos CA1 (P-043): the deal panel knows when it has unsaved edits, and asks before closing.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dealFormDirty } from "@/lib/deal-form";

const deal = {
  name: "Deal de prueba",
  amount: 1000,
  close_date: null,
  meddpicc: { m: { score: 1 } },
};

describe("dealFormDirty", () => {
  it("is clean when nothing changed, and null equals undefined", () => {
    expect(dealFormDirty(deal, { ...deal })).toBe(false);
    expect(dealFormDirty({ ...deal, close_date: undefined }, deal)).toBe(false);
  });
  it("sees a changed field or a changed nested score", () => {
    expect(dealFormDirty({ ...deal, name: "Otro" }, deal)).toBe(true);
    expect(dealFormDirty({ ...deal, meddpicc: { m: { score: 2 } } }, deal)).toBe(true);
  });
  it("ignores fields the form does not edit (the stage is saved on its own)", () => {
    expect(dealFormDirty({ ...deal, stage: "won" }, { ...deal, stage: "lost" })).toBe(false);
  });
});

describe("the panel is guarded", () => {
  it("DealDetail asks through useUnsavedGuard with a save that reports success", () => {
    const src = readFileSync("src/routes/_authenticated/deals.tsx", "utf8");
    expect(src).toContain('from "@/hooks/use-unsaved-guard"');
    expect(src).toMatch(/useUnsavedGuard\(dirty, \(\) => save\(\)\)/);
    expect(src).toMatch(/async function save\(\): Promise<boolean>/);
  });
});
