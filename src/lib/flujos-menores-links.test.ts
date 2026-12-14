import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

// specs/tanda-flujos-menores CA1 (P-051): the three CTAs go straight to the real address.
describe("CTAs de la puesta en marcha (P-051)", () => {
  it.each([
    "src/components/home/home-cards.tsx",
    "src/lib/home-cards.ts",
    "src/components/onboarding/pipeline.tsx",
    "src/routes/_authenticated/route.tsx",
    "src/components/shell/sidebar.tsx",
  ])("%s no enlaza a /setup", (file) => {
    expect(read(file)).not.toMatch(/["']\/setup["']/);
  });

  it("/setup sigue redirigiendo para enlaces viejos", () => {
    expect(read("src/routes/_authenticated/setup.tsx")).toContain("setupRedirect");
  });
});

// CA3 (P-054): the screen is called «Conexiones»; errors name it by its real name.
describe("errores de Drive y Apify (P-054)", () => {
  it.each([
    "src/lib/drive.ts",
    "src/lib/google-drive.ts",
    "src/lib/apify.ts",
    "src/lib/apify-gateway.ts",
  ])("%s dice «en Conexiones»", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/en Integraciones/);
    expect(src).toMatch(/en Conexiones/);
  });
});
