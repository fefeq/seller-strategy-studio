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
    expect(onboardingProgress(s("roadmap"), 60)).toEqual({ step: 7, of: 7, left: 1 });
  });
  it("without a session, or with an unknown step, it is step 1 with all 7 left", () => {
    expect(onboardingProgress(null, 0)).toEqual({ step: 1, of: 7, left: 7 });
    expect(onboardingProgress(s("old-step"), 0)).toEqual({ step: 1, of: 7, left: 7 });
  });
  it("hides when the strategy is complete, when the person hid it, or while the progress is unknown", () => {
    expect(onboardingProgress(s("roadmap"), 100)).toBeNull();
    expect(onboardingProgress(s("blocks", "2026-12-01T00:00:00Z"), 40)).toBeNull();
    expect(onboardingProgress(s("blocks"), undefined)).toBeNull();
    expect(onboardingProgress(undefined, 10)).toBeNull();
  });
});
