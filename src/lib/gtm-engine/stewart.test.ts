import { describe, expect, it } from "vitest";
import { FindingSchema, computeReviewVerdict, reviewSkillOutput, type Finding } from "./stewart";
import { SKILLS } from "./skills";
import { BRIEF, SOURCES, cleanIcpOutput } from "./fixtures";

const f = (severidad: Finding["severidad"], estado: Finding["estado"] = "ABIERTO"): Finding => ({
  id: `X-${severidad}`,
  severidad,
  tipo: "FRAMEWORK",
  evidencia: "evidencia",
  accion: "acción",
  estado,
});

describe("FindingSchema", () => {
  it("requires non-empty evidence and action", () => {
    expect(FindingSchema.safeParse(f("MINOR")).success).toBe(true);
    expect(FindingSchema.safeParse({ ...f("MINOR"), evidencia: "   " }).success).toBe(false);
    expect(FindingSchema.safeParse({ ...f("MINOR"), accion: "" }).success).toBe(false);
    expect(FindingSchema.safeParse({ ...f("MINOR"), severidad: "CRITICAL" }).success).toBe(false);
  });
});

describe("computeReviewVerdict", () => {
  it("approves with no findings or only MINORs", () => {
    expect(computeReviewVerdict([]).veredicto).toBe("APROBADO");
    expect(computeReviewVerdict([f("MINOR"), f("MINOR")]).veredicto).toBe("APROBADO");
  });
  it("returns on any open BLOCKER or MAJOR", () => {
    expect(computeReviewVerdict([f("MAJOR")]).veredicto).toBe("DEVUELTO");
    expect(computeReviewVerdict([f("MINOR"), f("BLOCKER")]).veredicto).toBe("DEVUELTO");
  });
  it("ignores resolved findings and counts open ones", () => {
    const r = computeReviewVerdict([f("BLOCKER", "RESUELTO"), f("MAJOR", "RESUELTO"), f("MINOR")]);
    expect(r).toEqual({ veredicto: "APROBADO", abiertos: { BLOCKER: 0, MAJOR: 0, MINOR: 1 } });
  });
});

describe("reviewSkillOutput", () => {
  const base = { brief: BRIEF, knownSourceIds: SOURCES, skill: SKILLS["gtm-icp"] };

  it("approves a clean output with no findings", () => {
    const r = reviewSkillOutput({ ...base, output: cleanIcpOutput() });
    expect(r.veredicto).toBe("APROBADO");
    expect(r.findings).toEqual([]);
  });

  it("returns a HECHO without source as BLOCKER with evidence and action", () => {
    const o = cleanIcpOutput();
    o.claims[0].fuentes = [];
    const r = reviewSkillOutput({ ...base, output: o });
    expect(r.veredicto).toBe("DEVUELTO");
    expect(r.findings[0]).toMatchObject({ severidad: "BLOCKER", tipo: "FUENTE" });
    expect(r.findings[0].evidencia).toContain("C1");
    expect(r.findings.every((x) => FindingSchema.safeParse(x).success)).toBe(true);
  });

  it("a declared gap is a MINOR and does not return the work", () => {
    const o = cleanIcpOutput();
    o.criteriosCubiertos = ["CE1", "CE2"];
    o.gaps = [{ criterio: "CE3", motivo: "Sin datos" }];
    const r = reviewSkillOutput({ ...base, output: o });
    expect(r.veredicto).toBe("APROBADO");
    expect(r.findings).toEqual([
      expect.objectContaining({ severidad: "MINOR", tipo: "COBERTURA" }),
    ]);
  });

  it("merges valid adversarial findings and rejects those without evidence", () => {
    const r = reviewSkillOutput({
      ...base,
      output: cleanIcpOutput(),
      extraFindings: [f("MAJOR"), { ...f("BLOCKER"), evidencia: "" }, "no es un hallazgo"],
    });
    expect(r.veredicto).toBe("DEVUELTO");
    expect(r.findings).toHaveLength(1);
    expect(r.rechazados.map((x) => x.index)).toEqual([1, 2]);
  });

  it("an invalid shape is a BLOCKER", () => {
    const r = reviewSkillOutput({ ...base, output: null });
    expect(r.veredicto).toBe("DEVUELTO");
    expect(r.findings[0]).toMatchObject({ severidad: "BLOCKER", tipo: "CONTRATO" });
  });
});
