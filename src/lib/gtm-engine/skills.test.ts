import { describe, expect, it } from "vitest";
import { SKILL_IDS, SKILLS, checkSkillContract, getSkill, missingBriefInputs } from "./skills";
import { BRIEF, cleanIcpOutput } from "./fixtures";

describe("skill catalogue", () => {
  it("defines the three first skills with inputs, checklist and output contract", () => {
    expect(SKILL_IDS).toEqual(["gtm-icp", "gtm-mensaje", "gtm-campana"]);
    for (const id of SKILL_IDS) {
      const s = SKILLS[id];
      expect(s.id).toBe(id);
      expect(s.inputs.length).toBeGreaterThan(0);
      expect(s.checklist.length).toBeGreaterThanOrEqual(4);
      expect(s.salida.artefactosRequeridos.length).toBeGreaterThan(0);
      expect(new Set(s.checklist.map((c) => c.id)).size).toBe(s.checklist.length);
    }
  });

  it("getSkill returns null for unknown ids", () => {
    expect(getSkill("gtm-icp")?.nombre).toBeTruthy();
    expect(getSkill("toString")).toBeNull();
  });

  it("missingBriefInputs lists required brief fields only", () => {
    expect(missingBriefInputs(SKILLS["gtm-mensaje"], BRIEF)).toEqual([]);
    expect(missingBriefInputs(SKILLS["gtm-icp"], { objetivo: "x", criteriosExito: [] })).toEqual([
      "segmento",
      "oferta",
      "criteriosExito",
    ]);
  });
});

describe("checkSkillContract", () => {
  it("passes a clean gtm-icp output", () => {
    expect(checkSkillContract(SKILLS["gtm-icp"], cleanIcpOutput())).toEqual([]);
  });

  it("flags missing artifacts, too few facts and the wrong skill", () => {
    const o = cleanIcpOutput();
    o.artefactos = o.artefactos.filter((a) => a.tipo !== "buying-committee");
    o.claims = o.claims.filter((c) => c.tipo !== "HECHO");
    expect(checkSkillContract(SKILLS["gtm-icp"], o).map((e) => e.code)).toEqual([
      "ARTEFACTO_FALTANTE",
      "HECHOS_INSUFICIENTES",
    ]);
    expect(checkSkillContract(SKILLS["gtm-campana"], cleanIcpOutput()).map((e) => e.code)).toEqual([
      "SKILL_EQUIVOCADO",
      "ARTEFACTO_FALTANTE",
    ]);
  });
});
