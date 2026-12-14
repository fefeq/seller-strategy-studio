// The names of the 7 steps of the Puesta en marcha, as the step bar and its meta line say them (specs/ui-amigable capa 5).
import { STEP_IDS, type Step } from "@/lib/onboarding";

export const STEP_LABELS: Record<Step, string> = {
  basics: "Lo básico",
  depth: "Profundidad",
  sources: "Tus fuentes",
  reading: "Lectura",
  diagnosis: "Líneas de negocio",
  blocks: "Revisión",
  roadmap: "El pipeline que necesitas",
};

/** «Paso 3 de 7 · Tus fuentes»: the `text-meta` line under the bar on steps 2–7. */
export const stepMeta = (step: Step) =>
  `Paso ${STEP_IDS.indexOf(step) + 1} de ${STEP_IDS.length} · ${STEP_LABELS[step]}`;

/** The h1 of the steps that have no headline of their own: it names the step in plain words (P1, D19). */
export const STEP_TITLES = {
  depth: "¿Cuánto quieres que lea Nokko?",
  sources: "Dale tus fuentes a Nokko",
  diagnosis: "Tus líneas de negocio",
  blocks: "Revisa tu propuesta",
  roadmap: "El pipeline que necesitas",
} as const;
