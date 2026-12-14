// F-012 (specs/benchmark-win-rate, CA3, CA5): only two cited figures, and the company's own closed deals take over.
import { describe, expect, it } from "vitest";
import { actuals } from "@/lib/pipeline-real";
import {
  BENCHMARK_SOURCE,
  WIN_RATE_BENCHMARKS,
  benchmarkQuote,
  benchmarkReferenceText,
  hasOwnWinRate,
} from "@/lib/win-rate-benchmark";

const NOW = new Date("2026-11-15T12:00:00Z");
const closedDaysAgo = (days: number) => ({
  segment_id: "a",
  amount: 1000,
  stage: "won",
  close_date: null,
  closed_at: new Date(NOW.getTime() - days * 86_400_000).toISOString(),
  updated_at: NOW.toISOString(),
  created_at: "2025-01-01T00:00:00Z",
});

describe("benchmark constants (CA5)", () => {
  it("are only the two of D2, each with figure, definition, source, year and URL", () => {
    expect(WIN_RATE_BENCHMARKS.map((b) => [b.id, b.value])).toEqual([
      ["new_logo", 19],
      ["expansion", 45],
    ]);
    for (const b of WIN_RATE_BENCHMARKS) {
      expect(b.definition).toContain("ganadas sobre abiertas");
      expect(b.publisher).toBe("Ebsta + Pavilion");
      expect(b.report).toBe("GTM Benchmarks Report 2025");
      expect(b.year).toBe(2025);
      expect(b.url).toMatch(/^https:\/\//);
      expect(benchmarkQuote(b)).toContain(b.url);
      expect(benchmarkQuote(b)).toContain(`${b.value}\u00a0%`);
      expect(b.page).toBe("p.\u00a06");
      expect(benchmarkQuote(b)).toContain("p.\u00a06");
    }
    expect(BENCHMARK_SOURCE).toBe("ebsta_pavilion_2025");
  });

  it("the reference line names both figures and compares nothing (S5)", () => {
    expect(benchmarkReferenceText()).toBe(
      "Referencia de mercado: 19\u00a0% nuevo logo · 45\u00a0% expansión (Ebsta + Pavilion, 2025, p.\u00a06)",
    );
  });
});

describe("the company's own win rate takes over (CA3, S2)", () => {
  it.each([
    [[], false],
    [[1], true],
    [[366], false],
  ])("closed deals %j days ago → own win rate %s", (ages, own) => {
    expect(hasOwnWinRate(actuals(ages.map(closedDaysAgo), NOW))).toBe(own);
  });
});
