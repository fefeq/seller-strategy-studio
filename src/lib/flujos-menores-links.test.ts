import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

// specs/tanda-flujos-menores CA1 (P-051): the three CTAs go straight to the real address.
describe("CTAs de la puesta en marcha (P-051)", () => {
  it.each([
    "src/components/onboarding/home-card.tsx",
    "src/components/onboarding/pipeline.tsx",
    "src/routes/_authenticated/route.tsx",
  ])("%s no enlaza a /setup", (file) => {
    expect(read(file)).not.toMatch(/["']\/setup["']/);
  });

  it("/setup sigue redirigiendo para enlaces viejos", () => {
    expect(read("src/routes/_authenticated/setup.tsx")).toContain("setupRedirect");
  });
});
