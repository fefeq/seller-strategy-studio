// specs/onboarding-v2 · CA7, D10, D20 · T16–T19: «El pipeline que necesitas» = quarter quota ÷ approved win rate.
import { describe, expect, it } from "vitest";
import { firstNumber, firstNumberHeadline, quarterLabel } from "@/lib/first-number";
import { formatMoney } from "@/lib/money";

const eur = (n: number) => formatMoney(n, "EUR");
const usd = (n: number) => formatMoney(n, "USD");
const seg = (name: string, winRate: number | null) => ({ name, winRate });

describe("firstNumber", () => {
  it("T16: one segment, one figure with its account", () => {
    const r = firstNumber({ quota: 100000, segments: [seg("Mid", 25)], currency: "EUR" });
    expect(r.status).toBe("ok");
    expect(r.lines).toEqual([{ name: "Mid", winRate: 25, pipeline: 400000, extreme: null }]);
    expect(r.range).toEqual({ min: 400000, max: 400000 });
    expect(firstNumberHeadline(r, eur)).toBe(`Necesitas ${eur(400000)} de pipeline este trimestre`);
  });

  it("T17: several segments give a range, one line each, no average and no split", () => {
    const r = firstNumber({
      quota: 100000,
      segments: [seg("A", 25), seg("B", 20), seg("C", 40)],
      currency: "EUR",
    });
    expect(r.lines.map((l) => [l.name, l.pipeline, l.extreme])).toEqual([
      ["A", 400000, null],
      ["B", 500000, "max"],
      ["C", 250000, "min"],
    ]);
    expect(r.range).toEqual({ min: 250000, max: 500000 });
    expect(firstNumberHeadline(r, eur)).toBe(
      `Necesitas entre ${eur(250000)} y ${eur(500000)} de pipeline este trimestre`,
    );
  });

  it("D20: whole figures (normal rounding) and win rates with decimals", () => {
    const r = firstNumber({ quota: 1000, segments: [seg("A", 33.3)], currency: "EUR" });
    expect(r.lines[0]!.pipeline).toBe(3003);
  });

  it("T19a: an empty quota is «sin dato», never 0", () => {
    for (const quota of [null, 0]) {
      const r = firstNumber({ quota, segments: [seg("A", 25)], currency: "EUR" });
      expect(r.status).toBe("sin_dato");
      expect(r.range).toBeNull();
      expect(r.lines[0]!.pipeline).toBeNull();
      expect(r.missing).toContain("quota");
      expect(firstNumberHeadline(r, eur)).toBe("Pipeline necesario: sin dato");
    }
  });

  it("T19b: a segment without win rate says so and the rest still calculate", () => {
    const r = firstNumber({
      quota: 100000,
      segments: [seg("A", null), seg("B", 20), seg("C", 0)],
      currency: "EUR",
    });
    expect(r.status).toBe("ok");
    expect(r.lines.map((l) => l.pipeline)).toEqual([null, 500000, null]);
    expect(r.missing).toEqual(["win_rate"]);
    expect(firstNumberHeadline(r, eur)).toBe(`Necesitas ${eur(500000)} de pipeline este trimestre`);
  });

  it("without any usable win rate (or any segment) it is «sin dato»", () => {
    const none = firstNumber({ quota: 100000, segments: [seg("A", null)], currency: "EUR" });
    expect(none.status).toBe("sin_dato");
    expect(none.missing).toEqual(["win_rate"]);
    const empty = firstNumber({ quota: 100000, segments: [], currency: "EUR" });
    expect(empty.status).toBe("sin_dato");
    expect(empty.missing).toEqual(["segments"]);
  });

  it("T18: two currencies are labelled apart, never converted; a quota in another currency is «sin dato»", () => {
    const input = { quota: 100000, segments: [seg("A", 25)] };
    const inEur = firstNumber({ ...input, currency: "EUR" });
    const inUsd = firstNumber({ ...input, currency: "USD" });
    expect(inEur.range).toEqual(inUsd.range);
    expect(firstNumberHeadline(inUsd, usd)).toContain(usd(400000));
    expect(firstNumberHeadline(inUsd, usd)).not.toContain("€");
    const mixed = firstNumber({ ...input, currency: "EUR", quotaCurrency: "USD" });
    expect(mixed.status).toBe("sin_dato");
    expect(mixed.missing).toEqual(["currency"]);
  });
});

describe("quarterLabel", () => {
  it("names the months of the quarter", () => {
    expect(quarterLabel("2026-Q4")).toBe("oct – dic 2026");
    expect(quarterLabel("2027-Q1")).toBe("ene – mar 2027");
  });
});
