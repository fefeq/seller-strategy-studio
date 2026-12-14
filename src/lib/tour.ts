// specs/recorrido-guiado: steps and rules of the guided tour. Pure and tested; the screens only draw what this says.
import { canUseAdvisor } from "@/lib/advisor";
import { onboardingDone } from "@/lib/onboarding";

export type TourStepId =
  "home-today" | "strategy-tabs" | "strategy-review" | "inbox-decide" | "agent";

type Place = { side: "top" | "bottom"; align: "start" | "center" | "end" };

export type TourVariant = {
  /** The `data-tour` value on the real action. */
  anchor: string;
  title: string;
  body: string;
  /** Added from md up only (keyboard shortcuts). */
  desktopExtra?: string;
  place: Place;
  mobilePlace?: Place;
};

export type TourStep = {
  id: TourStepId;
  path: "/home" | "/strategy" | "/inbox";
  /** Exclusive: the first one visible on screen is shown, and together they count as one step. */
  variants: TourVariant[];
  allowed?: (roles: string[]) => boolean;
};

/** Maga's five steps with Varo's texts. Ceiling: five; a new one replaces one. */
export const TOUR_STEPS: TourStep[] = [
  {
    id: "home-today",
    path: "/home",
    variants: [
      {
        anchor: "home-today",
        title: "Tu día, en una lista",
        body: "Lo que espera tu decisión hoy. Elige cuánto tiempo tienes y verás sólo lo que cabe.",
        place: { side: "bottom", align: "start" },
      },
    ],
  },
  {
    id: "strategy-tabs",
    path: "/strategy",
    variants: [
      {
        anchor: "strategy-tabs",
        title: "Tu estrategia, siempre a mano",
        body: "Tu ICP, tus segmentos y tus mensajes. De aquí sale todo lo que Nokko te sugiere.",
        place: { side: "bottom", align: "start" },
      },
    ],
  },
  {
    id: "strategy-review",
    path: "/strategy",
    allowed: canUseAdvisor,
    variants: [
      {
        anchor: "strategy-review",
        title: "Mejora tu estrategia con datos",
        body: "Pide una revisión con IA. Lo que proponga llega a Sugerencias y sólo se aplica si aceptas.",
        place: { side: "bottom", align: "center" },
      },
    ],
  },
  {
    id: "inbox-decide",
    path: "/inbox",
    variants: [
      {
        anchor: "inbox-decide",
        title: "Aquí decides",
        body: "Riesgos y próximos pasos, cada uno con su porqué. Nada sale sin tu permiso.",
        place: { side: "top", align: "end" },
      },
      {
        anchor: "inbox-empty",
        title: "Aquí decides",
        body: "Hoy estás al día. Cuando Nokko vea un riesgo o un próximo paso, lo traerá aquí.",
        place: { side: "bottom", align: "center" },
      },
    ],
  },
  {
    id: "agent",
    path: "/inbox",
    variants: [
      {
        // specs/ui-amigable S2: «Pregúntale a Nokko» on top of the sidebar (bar and rail); the bottom bar on the phone.
        anchor: "agent",
        title: "¿Dudas? Pregúntale a Nokko",
        body: "Te ayuda a priorizar, preparar una llamada o escribir a una cuenta.",
        desktopExtra: "Ábrelo con ⌘J.",
        place: { side: "bottom", align: "start" },
        mobilePlace: { side: "top", align: "end" },
      },
    ],
  },
];

export const bodyOf = (v: TourVariant, mobile: boolean) =>
  mobile || !v.desktopExtra ? v.body : `${v.body} ${v.desktopExtra}`;

export const TOUR_TOASTS: Record<
  "finish" | "skip" | "dismiss",
  { title: string; description?: string }
> = {
  finish: {
    title: "Recorrido terminado",
    description: "Puedes volver a verlo desde tu menú › Ver recorrido.",
  },
  skip: { title: "Puedes seguirlo desde tu menú › Seguir recorrido." },
  dismiss: { title: "No volverá a aparecer solo. Puedes verlo desde tu menú › Ver recorrido." },
};

export const stepsForRoles = (roles: string[]) =>
  TOUR_STEPS.filter((s) => !s.allowed || s.allowed(roles));

/** What `user_tour_state` remembers about a person. */
export type TourRow = {
  seen_at: string | null;
  dismissed_at: string | null;
  /** The step id, never its index (S7). */
  last_step: string | null;
};

/** The person's Puesta en marcha in the current company, and whether they created it (D14). */
export type OnboardingFacts = { createdOrg: boolean; session: { step: string | null } | null };

export type StartFacts = {
  hasOrg: boolean;
  demo: boolean;
  path: string;
  /** null = no row; undefined = not read, or the read failed. */
  state: TourRow | null | undefined;
  /** undefined = not read, or the read failed: it is never taken as «no session». */
  onboarding: OnboardingFacts | undefined;
};

/** CA1 · D8 · D14 · S8. Only on Inicio, which also keeps it off the Puesta en marcha. */
export function shouldAutoStart({ hasOrg, demo, path, state, onboarding }: StartFacts): boolean {
  if (!hasOrg || demo || path !== "/home") return false;
  if (state === undefined || state?.seen_at || state?.dismissed_at) return false;
  if (!onboarding) return false;
  if (onboarding.createdOrg) return onboardingDone(onboarding.session);
  return onboarding.session === null || onboardingDone(onboarding.session);
}

export type TourEvent =
  | { type: "open" }
  /** The opening was written but the person left before any card showed. */
  | { type: "unseen" }
  | { type: "step"; stepId: TourStepId }
  | { type: "finish" }
  | { type: "dismiss" };

/** S9: the columns each event writes; anything not listed is left as it was. */
export function exitPatch(event: TourEvent, row: TourRow | null, now: string): Partial<TourRow> {
  switch (event.type) {
    case "open":
      return row?.seen_at ? {} : { seen_at: now };
    case "unseen":
      return { seen_at: null };
    case "step":
      return { last_step: event.stepId };
    case "finish":
      return { last_step: null };
    case "dismiss":
      return { dismissed_at: now, last_step: null };
  }
}

export type TourDirection = 1 | -1;

const left = (steps: TourStep[], missing: string[]) => steps.filter((s) => !missing.includes(s.id));

/** «2 de 5»: the total drops when an anchor turns out not to be on screen (U5). */
export function position(steps: TourStep[], missing: string[], id: TourStepId) {
  const list = left(steps, missing);
  return { n: list.findIndex((s) => s.id === id) + 1, total: list.length };
}

export function neighbour(
  steps: TourStep[],
  missing: string[],
  id: TourStepId,
  direction: TourDirection,
): TourStep | undefined {
  for (let i = steps.findIndex((s) => s.id === id) + direction; steps[i]; i += direction)
    if (!missing.includes(steps[i]!.id)) return steps[i];
  return undefined;
}

/** CA2: where to go when the anchor of `id` never showed up. */
export function afterMissing(
  steps: TourStep[],
  missing: string[],
  id: TourStepId,
  direction: TourDirection,
  shownAny: boolean,
):
  | { type: "go"; stepId: TourStepId; direction: TourDirection }
  | { type: "finish" }
  | { type: "close" } {
  const gone = [...missing, id];
  const next = neighbour(steps, gone, id, direction);
  if (next) return { type: "go", stepId: next.id, direction };
  if (direction === -1) {
    const ahead = neighbour(steps, gone, id, 1);
    if (ahead) return { type: "go", stepId: ahead.id, direction: 1 };
  }
  return { type: shownAny ? "finish" : "close" };
}

/** E14: «Seguir recorrido · X de Y» only with a saved step that this role still has. */
export function menuEntry(row: TourRow | null, roles: string[]) {
  const steps = stepsForRoles(roles);
  const at = steps.findIndex((s) => s.id === row?.last_step);
  return at < 0
    ? { label: "Ver recorrido", counter: null, startAt: steps[0]!.id }
    : {
        label: "Seguir recorrido",
        counter: `${at + 1} de ${steps.length}`,
        startAt: steps[at]!.id,
      };
}
