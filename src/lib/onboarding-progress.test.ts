// specs/ui-amigable D8 · diseno.md capa 2: the sidebar's Puesta en marcha card says «Paso N de 7» and «te faltan N»,
// counted over the 7 steps of STEP_IDS; it only shows while something is missing.
import { describe, expect, it } from "vitest";
import { STEP_IDS, onboardingProgress } from "./onboarding";

const s = (step: string | null, completed_at: string | null = null) => ({ step, completed_at });

describe("onboardingProgress (sidebar card, D8)", () => {
  it("counts over the 7 steps of the Puesta en marcha", () => {
    expect(STEP_IDS).toHaveLength(7);
    expect(onboardingProgress(s("basics"), 10)).toEqual({ step: 1, of: 7, left: 7 });
    expect(onboardingProgress(s("sources"), 10)).toEqual({ step: 3, of: 7, left: 5 });
    expect(onboardingProgress(s("blocks"), 60)).toEqual({ step: 6, of: 7, left: 2 });
  });
  // D12 · R4: same rule as the Inicio card (showRoadmapCard): no onboarding session, no card.
  it("without a session it does not show; an unknown step is step 1 with all 7 left", () => {
    expect(onboardingProgress(null, 0)).toBeNull();
    expect(onboardingProgress(s("old-step"), 0)).toEqual({ step: 1, of: 7, left: 7 });
  });
  it("never says «Paso 7 de 7» while the strategy is below 100 %: the roadmap counts as step 6, 2 left", () => {
    expect(onboardingProgress(s("roadmap"), 60)).toEqual({ step: 6, of: 7, left: 2 });
    expect(onboardingProgress(s("roadmap"), 99)).toEqual({ step: 6, of: 7, left: 2 });
  });
  it("hides when the strategy is complete, when the person hid it, or while the progress is unknown", () => {
    expect(onboardingProgress(s("roadmap"), 100)).toBeNull();
    expect(onboardingProgress(s("blocks", "2026-12-01T00:00:00Z"), 40)).toBeNull();
    expect(onboardingProgress(s("blocks"), undefined)).toBeNull();
    expect(onboardingProgress(undefined, 10)).toBeNull();
  });
});
