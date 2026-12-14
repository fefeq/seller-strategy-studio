// Onboarding reading progress (pure; tested): which steps the `onboarding_read` job will run for its input, where it is
// now and a time range for what is left. Mirrors the order and conditions of runOnboardingRead
// (src/lib/onboarding.server.ts). The ranges come from the real «A fondo» reading of Postin measured on 2026-12-05
// (specs/onboarding-v3/informe-postin.md: web ~5 s, market ~6 s, strategy ~35 s, debate ~21 s, ~78 s in total) with
// margin; documents were not measured (PDFs are transcribed by AI), so their range stays wide (D4, D11).
import { jsonObject } from "@/lib/json";
import type { Json } from "@/integrations/supabase/types";

export type PlannedStep = { key: string; label: string; minS: number; maxS: number };

const WEB: PlannedStep = { key: "web", label: "Leer tu web", minS: 5, maxS: 20 };
const DOCS: PlannedStep = { key: "docs", label: "Leer tus documentos", minS: 15, maxS: 90 };
const MARKET: PlannedStep = { key: "market", label: "Mercado y competidores", minS: 5, maxS: 20 };
const STRATEGY: PlannedStep = {
  key: "strategy",
  label: "Proponer tu estrategia",
  minS: 30,
  maxS: 75,
};
const DEBATE: PlannedStep = { key: "debate", label: "Debate de los C-Levels", minS: 15, maxS: 45 };

/** The steps the job will run for this input, in order. */
export function readingPlan(input: Json | null | undefined): PlannedStep[] {
  const o = jsonObject(input) ?? {};
  const deep = o.depth === "deep";
  const hasWeb = typeof o.url === "string" && o.url.trim() !== "";
  const hasDocs = Array.isArray(o.sources) && o.sources.length > 0;
  return [
    ...(hasWeb ? [WEB] : []),
    ...(hasDocs ? [DOCS] : []),
    ...(deep ? [MARKET] : []),
    STRATEGY,
    ...(deep ? [DEBATE] : []),
  ];
}

/** Which planned step a job `step` text belongs to (the texts written by runOnboardingRead). */
function stepKey(step: string): string | null {
  const s = step.trim().toLowerCase();
  if (s === "leyendo tu web") return "web";
  if (/^leyendo \d+ documentos?$/.test(s)) return "docs";
  if (s === "mercado y competidores") return "market";
  if (s === "proponiendo tu estrategia") return "strategy";
  if (s === "debate de los c-levels") return "debate";
  return null;
}

export type ReadingProgress = {
  /** 1-based position of the current step; 0 while waiting for its turn. */
  current: number;
  total: number;
  /** Seconds left, as a range: the current step and all the ones after it. */
  leftMinS: number;
  leftMaxS: number;
};

/** Progress of a running reading, or null when the step is unknown (never invents a position). */
export function readingProgress(plan: PlannedStep[], step: string | null): ReadingProgress | null {
  if (!plan.length) return null;
  const sum = (from: number) =>
    plan.slice(from).reduce((a, p) => [a[0] + p.minS, a[1] + p.maxS], [0, 0]);
  if (!step) {
    const [leftMinS, leftMaxS] = sum(0);
    return { current: 0, total: plan.length, leftMinS, leftMaxS };
  }
  const key = stepKey(step);
  const i = key ? plan.findIndex((p) => p.key === key) : -1;
  if (i < 0) return null;
  const [leftMinS, leftMaxS] = sum(i);
  return { current: i + 1, total: plan.length, leftMinS, leftMaxS };
}

/** «Parte 2 de 4 · faltan 2–5 min» (or «esperando turno · …»). «Paso» is only the step of the onboarding (N1). */
export function progressText(p: ReadingProgress): string {
  const lo = Math.max(1, Math.round(p.leftMinS / 60));
  const hi = Math.max(lo, Math.ceil(p.leftMaxS / 60));
  const left =
    hi <= 1 ? "falta menos de 1 min" : lo === hi ? `faltan ~${hi} min` : `faltan ${lo}–${hi} min`;
  return p.current
    ? `Parte ${p.current} de ${p.total} · ${left}`
    : `Esperando turno · ${p.total} ${p.total === 1 ? "parte" : "partes"} · ${left}`;
}

/** Upper bound, in whole minutes, of the machine reading of a depth with the company web (no documents). */
export function readingMinutes(depth: string): number {
  const max = readingPlan({ depth, url: "web" }).reduce((a, p) => a + p.maxS, 0);
  return Math.max(1, Math.ceil(max / 60));
}

/** Depth card copy: how long Nokko reads (measured) and how long the person reviews (the real time of the onboarding, D11). */
export const DEPTH_REVIEW: Record<"express" | "standard" | "deep", string> = {
  express: "Tu revisión: unos 10 min",
  standard: "Tu revisión: unos 20 min",
  deep: "Tu revisión: 30 min o más",
};
export function depthTimeText(depth: "express" | "standard" | "deep"): string {
  const m = readingMinutes(depth);
  return `Lectura en ${m === 1 ? "menos de 1 min" : `menos de ${m} min`} · ${DEPTH_REVIEW[depth]}`;
}
