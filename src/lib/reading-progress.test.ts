import { describe, expect, it } from "vitest";
import {
  depthTimeText,
  progressText,
  readingMinutes,
  readingPlan,
  readingProgress,
} from "./reading-progress";

const keys = (input: Parameters<typeof readingPlan>[0]) => readingPlan(input).map((p) => p.key);

describe("readingPlan", () => {
  it("express with web only: web then strategy", () => {
    expect(keys({ depth: "express", url: "postinapp.com" })).toEqual(["web", "strategy"]);
  });
  it("deep with web and documents: every step in the job's order", () => {
    expect(keys({ depth: "deep", url: "x.com", sources: [{ id: "1" }] })).toEqual([
      "web",
      "docs",
      "market",
      "strategy",
      "debate",
    ]);
  });
  it("no web and no documents: only the strategy step; blank url does not count", () => {
    expect(keys({ url: "  " })).toEqual(["strategy"]);
    expect(keys(null)).toEqual(["strategy"]);
  });
});

describe("readingProgress", () => {
  const plan = readingPlan({ depth: "deep", url: "x.com", sources: [{ id: "1" }] });
  it("maps the job's step texts to their position", () => {
    expect(readingProgress(plan, "Leyendo tu web")?.current).toBe(1);
    expect(readingProgress(plan, "Leyendo 3 documentos")?.current).toBe(2);
    expect(readingProgress(plan, "Leyendo 1 documento")?.current).toBe(2);
    expect(readingProgress(plan, "Mercado y competidores")?.current).toBe(3);
    expect(readingProgress(plan, "Proponiendo tu estrategia")?.current).toBe(4);
    expect(readingProgress(plan, "Debate de los C-Levels")).toMatchObject({ current: 5, total: 5 });
  });
  it("time left shrinks as steps advance", () => {
    const a = readingProgress(plan, "Leyendo tu web")!;
    const b = readingProgress(plan, "Proponiendo tu estrategia")!;
    expect(b.leftMaxS).toBeLessThan(a.leftMaxS);
    expect(b.leftMinS).toBe(30 + 15);
  });
  it("waiting for its turn: position 0 and the whole plan left", () => {
    expect(readingProgress(plan, null)).toMatchObject({ current: 0, total: 5 });
  });
  it("unknown step or step outside the plan: no invented position", () => {
    expect(readingProgress(plan, "Algo nuevo")).toBeNull();
    expect(readingProgress(readingPlan({ url: "x.com" }), "Mercado y competidores")).toBeNull();
  });
});

describe("progressText", () => {
  it("reads as part N of M with a minute range («Paso» is only the onboarding step)", () => {
    expect(progressText({ current: 2, total: 4, leftMinS: 120, leftMaxS: 300 })).toBe(
      "Parte 2 de 4 · faltan 2–5 min",
    );
  });
  it("short remainders and waiting", () => {
    expect(progressText({ current: 2, total: 2, leftMinS: 20, leftMaxS: 50 })).toBe(
      "Parte 2 de 2 · falta menos de 1 min",
    );
    expect(progressText({ current: 0, total: 1, leftMinS: 45, leftMaxS: 120 })).toBe(
      "Esperando turno · 1 parte · faltan 1–2 min",
    );
  });
});

describe("measured times (D11, CA12)", () => {
  it("a deep reading with web never estimates more than 3 minutes", () => {
    const plan = readingPlan({ depth: "deep", url: "postinapp.com" });
    expect(readingProgress(plan, null)!.leftMaxS).toBeLessThanOrEqual(180);
    expect(readingMinutes("deep")).toBeLessThanOrEqual(3);
  });
  it("each step range contains the time measured on Postin (web 5 s, market 6 s, strategy 35 s, debate 21 s)", () => {
    const plan = readingPlan({ depth: "deep", url: "postinapp.com" });
    const measured: Record<string, number> = { web: 5, market: 6, strategy: 35, debate: 21 };
    for (const p of plan) {
      expect(p.minS).toBeLessThanOrEqual(measured[p.key]!);
      expect(p.maxS).toBeGreaterThanOrEqual(measured[p.key]!);
    }
  });
  it("the depth card speaks of the person's review, never of a machine time over the measured one", () => {
    expect(depthTimeText("deep")).toBe("Lectura en menos de 3 min · Tu revisión: 30 min o más");
    expect(depthTimeText("express")).toMatch(/^Lectura en menos de 2 min · /);
  });
});
