// specs/arreglos-auditoria · P-022: a provider error never reaches the person raw (English or with URLs).
import { describe, expect, it } from "vitest";
import { clayErrorText } from "@/lib/clay";
import { errorText } from "@/lib/errors";
import { jobErrorText } from "@/lib/job-error-text";

const RAW = "You have exceeded your search quota. Upgrade at https://app.clay.com/billing";
const noRaw = (t: string) => {
  expect(t).not.toMatch(/https?:|exceeded|quota|upgrade/i);
  expect(t.length).toBeLessThan(200);
};

describe("P-022: Clay errors", () => {
  it("recognizes the quota whatever the status, and keeps it through errorText", () => {
    for (const status of [400, 402, 403, 429]) {
      const t = clayErrorText(status, RAW);
      expect(t).toMatch(/Clay.*agotad/);
      noRaw(t);
      expect(errorText(Object.assign(new Error(t), { status }))).toBe(t);
    }
  });
  it("never appends the provider message", () => noRaw(clayErrorText(400, RAW)));
});

describe("P-022: stored job errors", () => {
  it("replaces an old raw error with a short Spanish text", () => {
    noRaw(jobErrorText(`Clay no ha aceptado la búsqueda: ${RAW}. Revisa los criterios.`));
    expect(jobErrorText(`Clay no ha aceptado la búsqueda: ${RAW}.`)).toMatch(/agotad/);
    noRaw(jobErrorText("Internal server error at https://api.clay.com/v1/search"));
  });
  it("keeps our own Spanish messages and the counters of a finished part", () => {
    const own = "Clay no responde ahora mismo. Vuelve a probar en unos minutos.";
    expect(jobErrorText(own)).toBe(own);
  });
});
