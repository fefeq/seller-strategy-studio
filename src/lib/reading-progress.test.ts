import { describe, expect, it } from "vitest";
import { progressText, readingPlan, readingProgress } from "./reading-progress";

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
    expect(b.leftMinS).toBe(45 + 30);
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
  it("reads as step N of M with a minute range", () => {
    expect(progressText({ current: 2, total: 4, leftMinS: 120, leftMaxS: 300 })).toBe(
      "Paso 2 de 4 · faltan 2–5 min",
    );
  });
  it("short remainders and waiting", () => {
    expect(progressText({ current: 2, total: 2, leftMinS: 20, leftMaxS: 50 })).toBe(
      "Paso 2 de 2 · falta menos de 1 min",
    );
    expect(progressText({ current: 0, total: 1, leftMinS: 45, leftMaxS: 120 })).toBe(
      "Esperando turno · 1 paso · faltan 1–2 min",
    );
  });
});
