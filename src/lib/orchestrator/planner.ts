// Orchestrator: the user asks for a need, Nokko picks the services. Pure (tested in planner.test.ts).
// Catalogue of needs → services with rough cost (EUR), speed and quality; the planner orders them.

import type { KeyEntity, KeyNeed } from "@/lib/fit-key";

export type Service =
  | "apollo"
  | "clay"
  | "parallel"
  | "firecrawl"
  | "perplexity"
  | "apify"
  | "drive"
  | "posthog"
  | "stripe"
  | "ai";
export type Need =
  | "research_account"
  | "find_stakeholders"
  | "enrich_account"
  | "enrich_contact"
  | "find_email"
  | "find_phone"
  | "news_signals"
  | "icp_companies"
  | "case_studies"
  | "competitors"
  | "read_document"
  | "reviews";

export type NeedKey = { entity: KeyEntity; need?: KeyNeed } | null;
/**
 * The key each need asks fit-key for before any provider is called (exhaustive by type). Account needs need the
 * account domain; contact needs, an identifiable person; the rest search by topic or read a file and need none.
 */
export const NEED_KEYS: Record<Need, NeedKey> = {
  research_account: { entity: "cuenta", need: "research_account" },
  find_stakeholders: { entity: "cuenta", need: "find_stakeholders" },
  enrich_account: { entity: "cuenta", need: "enrich_account" },
  enrich_contact: { entity: "persona" },
  find_email: { entity: "persona" },
  find_phone: { entity: "persona" },
  news_signals: null,
  icp_companies: null,
  case_studies: null,
  competitors: null,
  read_document: null,
  reviews: null,
};

/** `cost` is in euros (EUR), whatever the company currency is: label it as such, never relabel or convert it. */
export type Option = { service: Service; cost: number; speed: 1 | 2 | 3; quality: 1 | 2 | 3 };

export const CAPABILITIES: Record<Need, { label: string; options: Option[] }> = {
  research_account: {
    label: "Investigar una cuenta",
    options: [
      { service: "firecrawl", cost: 0.02, speed: 3, quality: 2 },
      { service: "perplexity", cost: 0.01, speed: 3, quality: 2 },
      { service: "parallel", cost: 0.3, speed: 1, quality: 3 },
    ],
  },
  find_stakeholders: {
    label: "Encontrar stakeholders",
    options: [
      { service: "apollo", cost: 0, speed: 3, quality: 2 },
      { service: "clay", cost: 0.1, speed: 2, quality: 3 },
      { service: "firecrawl", cost: 0.02, speed: 2, quality: 1 },
    ],
  },
  enrich_account: {
    label: "Completar datos de una cuenta",
    options: [
      { service: "apollo", cost: 0.02, speed: 3, quality: 2 },
      { service: "parallel", cost: 0.05, speed: 2, quality: 3 },
      { service: "clay", cost: 0.1, speed: 2, quality: 3 },
    ],
  },
  enrich_contact: {
    label: "Completar datos de un contacto",
    options: [
      { service: "apollo", cost: 0.02, speed: 3, quality: 2 },
      { service: "clay", cost: 0.1, speed: 2, quality: 3 },
    ],
  },
  find_email: {
    label: "Conseguir un email",
    options: [
      { service: "apollo", cost: 0.02, speed: 3, quality: 3 },
      { service: "clay", cost: 0.1, speed: 2, quality: 3 },
    ],
  },
  find_phone: {
    label: "Conseguir un teléfono",
    options: [{ service: "apollo", cost: 0.15, speed: 1, quality: 3 }],
  },
  news_signals: {
    label: "Noticias y señales",
    options: [
      { service: "perplexity", cost: 0.01, speed: 3, quality: 2 },
      { service: "firecrawl", cost: 0.02, speed: 3, quality: 2 },
      { service: "apify", cost: 0.05, speed: 1, quality: 2 },
    ],
  },
  icp_companies: {
    label: "Buscar empresas por ICP",
    options: [
      { service: "apollo", cost: 0.05, speed: 3, quality: 2 },
      { service: "parallel", cost: 0.3, speed: 1, quality: 3 },
      { service: "clay", cost: 0.2, speed: 2, quality: 3 },
    ],
  },
  case_studies: {
    label: "Casos de éxito",
    options: [
      { service: "perplexity", cost: 0.01, speed: 3, quality: 2 },
      { service: "firecrawl", cost: 0.02, speed: 3, quality: 2 },
    ],
  },
  competitors: {
    label: "Analizar competidores",
    options: [
      { service: "perplexity", cost: 0.01, speed: 3, quality: 2 },
      { service: "firecrawl", cost: 0.02, speed: 3, quality: 2 },
      { service: "apify", cost: 0.05, speed: 1, quality: 3 },
    ],
  },
  read_document: {
    label: "Leer un documento",
    options: [{ service: "drive", cost: 0, speed: 3, quality: 3 }],
  },
  // NK-0171 R-2: public reviews of a declared competitor (Apify G2 robot); no other provider reads them.
  reviews: {
    label: "Reseñas de un competidor",
    options: [{ service: "apify", cost: 0.05, speed: 1, quality: 2 }],
  },
};

export type PlanInput = {
  need: Need;
  connected: Service[];
  /** Services that already answered this need for this record (cached data counts as free). */
  alreadyHave?: Service[];
  depth?: "quick" | "deep";
  budget: { remaining: number; automatic: boolean; paused: boolean; readFailed?: boolean };
};
export type Plan = {
  steps: Option[];
  skipped: { service: Service; reason: string }[];
  blocked: string | null;
};

export const BUDGET_UNREADABLE =
  "No se ha podido comprobar el gasto del mes: lo automático queda en pausa. Vuelve a intentarlo en un momento.";

/** Orders the services for a need: free/cached first; quick favours speed, deep favours quality; respects the budget. */
export function planFor(input: PlanInput): Plan {
  const cap = CAPABILITIES[input.need];
  const skipped: Plan["skipped"] = [];
  if (input.budget.automatic && input.budget.paused)
    return {
      steps: [],
      skipped,
      blocked: input.budget.readFailed
        ? BUDGET_UNREADABLE
        : "Límite mensual alcanzado: lo automático está en pausa hasta el mes que viene o hasta que el Owner lo suba.",
    };
  const usable = cap.options.filter((o) => {
    if (!input.connected.includes(o.service)) {
      skipped.push({ service: o.service, reason: "no conectado" });
      return false;
    }
    if (input.alreadyHave?.includes(o.service)) {
      skipped.push({ service: o.service, reason: "ya hay datos" });
      return false;
    }
    // Q-6 (NK-0173): manual actions are never paused by the limit — the person confirmed the cost;
    // they still log their spend. Only automatic work skips options over the remaining budget.
    if (input.budget.automatic && o.cost > input.budget.remaining) {
      skipped.push({ service: o.service, reason: "sin presupuesto" });
      return false;
    }
    return true;
  });
  const deep = input.depth === "deep";
  const score = (o: Option) =>
    (o.cost === 0 ? 100 : 0) +
    (deep ? o.quality * 10 + o.speed : o.speed * 10 + o.quality) -
    o.cost;
  const steps = [...usable].sort((a, b) => score(b) - score(a));
  return {
    steps,
    skipped,
    blocked: steps.length ? null : "Ningún servicio conectado puede cubrir esto ahora.",
  };
}

/**
 * Budget state: warn at 80 %, pause automatic work at 100 %; manual requests are never paused (planFor enforces it).
 * An empty limit (null) means no limit; a limit of 0 pauses everything automatic.
 */
export function budgetState(spent: number, limit: number | null) {
  if (limit === null) return { remaining: Infinity, warn: false, paused: false, pct: 0 };
  if (limit <= 0) return { remaining: 0, warn: true, paused: true, pct: 1 };
  const pct = spent / limit;
  return { remaining: Math.max(0, limit - spent), warn: pct >= 0.8, paused: pct >= 1, pct };
}

/**
 * Whether what a person asks for is stopped (onboarding reading, strategic review): only by a limit above 0
 * already reached. A limit of 0 or an unreadable spend pauses automatic work only (D10).
 */
export const limitReached = (spent: number, limit: number | null) =>
  limit !== null && limit > 0 && spent >= limit;

export function sourcesLine(used: { service: Service; cost: number | null }[]) {
  if (!used.length) return "";
  const names = [...new Set(used.map((u) => u.service))]
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join(", ");
  // An unknown cost is never added as zero: the line says «sin dato» instead of a total.
  if (used.some((u) => u.cost === null)) return `Fuentes: ${names} · coste: sin dato`;
  const total = used.reduce((s, u) => s + (u.cost ?? 0), 0);
  return `Fuentes: ${names} · coste aprox. ${total.toFixed(2).replace(".", ",")} €`;
}
