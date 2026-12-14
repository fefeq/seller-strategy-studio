import { describe, expect, it } from "vitest";
import { NAV, NAV_GROUPS, visibleItems } from "./nav";

// Ola 1 → Ronda 2A → B (specs/ui-amigable CA2): same assertions on the four groups of the B sidebar.
describe("Ola 1 → B: agrupación y avanzado", () => {
  it("CA-1 cuatro grupos y los destinos exactos en orden, sin perder ninguna ruta", () => {
    expect(NAV_GROUPS.map((g) => g.title)).toEqual([
      "Tu día",
      "Vender",
      "Tu estrategia",
      "Ajustes",
    ]);
    expect(NAV_GROUPS.map((g) => g.items.map((i) => i.to))).toEqual([
      ["/home", "/inbox", "/approvals"],
      ["/accounts", "/leads", "/deals", "/people", "/replies", "/discoveries"],
      [
        "/strategy",
        "/plays",
        "/metrics",
        "/products",
        "/hub",
        "/abm",
        "/advisor",
        "/cycle",
        "/debates",
        "/theory-u",
      ],
      ["/company", "/team", "/integrations", "/connect", "/memory", "/onboarding", "/setup"],
    ]);
    expect(NAV_GROUPS[0]?.collapsible).toBe(false);
    expect(NAV_GROUPS[1]?.collapsible).toBe(false);
  });
  it("CA-3 oculta solo tres destinos avanzados, no los elimina del catálogo", () => {
    const group = NAV_GROUPS.find((g) => g.key === "strategy");
    if (!group) throw new Error("Falta el grupo");
    const adv = ["/cycle", "/debates", "/theory-u"];
    expect(visibleItems(group, true).some((i) => adv.includes(i.to))).toBe(false);
    for (const to of adv) expect(visibleItems(group, true, true).map((i) => i.to)).toContain(to);
    expect(visibleItems(group, false, true).some((i) => i.to === "/advisor")).toBe(false);
    expect(NAV.map((i) => i.to)).toContain("/connect");
    expect(new Set(NAV.map((i) => i.to)).size).toBe(26);
  });
});
