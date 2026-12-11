// «Primeros pasos» guide in Inicio: four steps a new person follows in order. Pure so the card and tests agree.

import { onboardingDone } from "@/lib/onboarding";
import { canSeeTeam } from "@/lib/suggestion-board";

export type GuideStepId = "company" | "onboarding" | "search" | "metrics";
export type GuideInput = {
  hasCompany: boolean;
  onboardingStep: string | null | undefined;
  searched: boolean;
  metricsSeen: boolean;
};
export type GuideStep = { id: GuideStepId; title: string; body: string; done: boolean };

/** Search jobs that count as «lanzar una búsqueda» (people, ICP companies, a discovery run launched by hand). */
export const SEARCH_JOB_KINDS = ["icp_companies", "key_people", "discover"];

/**
 * onboarding-v3 P5/CA15: the step is done only when this company has at least one search job someone launched. Accounts,
 * ICP examples or automatic discoveries never count; an unknown count (failed read) is «not done», never a guess.
 */
export function searchedFromJobs(count: number | null | undefined): boolean {
  return typeof count === "number" && count > 0;
}

export function guideSteps(i: GuideInput): GuideStep[] {
  return [
    {
      id: "company",
      title: "Crea tu empresa",
      body: "Nombre, web y moneda: Nokko lo organiza todo por empresa.",
      done: i.hasCompany,
    },
    {
      id: "onboarding",
      title: "Completa la puesta en marcha",
      body: "Nokko lee tu web, te propone ICP, segmentos y posicionamiento, y tú apruebas.",
      done: onboardingDone({ step: i.onboardingStep ?? null }),
    },
    {
      id: "search",
      title: "Lanza tu primera búsqueda",
      body: "Empresas de tu ICP o personas clave: corre en segundo plano y te avisa al terminar.",
      done: i.searched,
    },
    {
      id: "metrics",
      title: "Mira tus Métricas",
      body: "Cobertura, embudo, CAC y finanzas a partir de lo que vas metiendo.",
      done: i.metricsSeen,
    },
  ];
}

/** First step not done (the one the guide highlights); null when everything is done. */
export function currentStep(steps: GuideStep[]): GuideStep | null {
  return steps.find((s) => !s.done) ?? null;
}

/** The guide shows until every step is done or the person hides it. */
export function showGuide(steps: GuideStep[], hidden: boolean): boolean {
  return !hidden && steps.some((s) => !s.done);
}

/** Per company and browser: whether Métricas was opened, and whether the guide was hidden. */
export const guideKey = (orgId: string, what: "metrics" | "hidden") =>
  `nokko-guide:${orgId}:${what}`;

/**
 * M-004 (specs/tanda-hallazgos): whether Inicio shows the «Primeros pasos» card for the current step. Creating the
 * company is for anybody without one; the onboarding is the leaders' job (the same rule that gates /onboarding and its
 * server functions: Owner or Sales Leader), so AE, SDR and the rest see their normal Inicio.
 */
export function onboardingCardFor(i: {
  id: GuideStepId | null;
  hidden: boolean;
  roles: string[];
}): boolean {
  if (i.id === "company") return true;
  return i.id === "onboarding" && !i.hidden && canSeeTeam(i.roles);
}
