import { describe, expect, it } from "vitest";
import { BriefGtmSchema, validateSkillOutput, type SkillOutput } from "./contracts";
import { BRIEF, SOURCES, cleanIcpOutput } from "./fixtures";

const codes = (out: unknown) => validateSkillOutput(out, BRIEF, SOURCES).errors.map((e) => e.code);
const edit = (fn: (o: SkillOutput) => void) => {
  const o = cleanIcpOutput();
  fn(o);
  return o;
};

describe("BriefGtmSchema", () => {
  it("accepts a valid brief", () => {
    expect(BriefGtmSchema.safeParse(BRIEF).success).toBe(true);
  });
  it("rejects malformed and duplicated criterion ids", () => {
    const bad = { ...BRIEF, criteriosExito: [{ id: "C1", texto: "x" }] };
    expect(BriefGtmSchema.safeParse(bad).success).toBe(false);
    const dup = { ...BRIEF, criteriosExito: [BRIEF.criteriosExito[0], BRIEF.criteriosExito[0]] };
    expect(BriefGtmSchema.safeParse(dup).success).toBe(false);
  });
  it("requires at least one success criterion", () => {
    expect(BriefGtmSchema.safeParse({ ...BRIEF, criteriosExito: [] }).success).toBe(false);
  });
});

describe("validateSkillOutput", () => {
  it("accepts a clean output", () => {
    const r = validateSkillOutput(cleanIcpOutput(), BRIEF, SOURCES);
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it("reports schema errors without throwing", () => {
    const r = validateSkillOutput({ skill: "gtm-icp" }, BRIEF, SOURCES);
    expect(r.ok).toBe(false);
    expect(r.output).toBeNull();
    expect(r.errors.every((e) => e.code === "SCHEMA")).toBe(true);
  });

  it("rejects a HECHO without sources", () => {
    expect(codes(edit((o) => (o.claims[0].fuentes = [])))).toEqual(["HECHO_SIN_FUENTE"]);
  });

  it("rejects a HECHO citing only an unknown source, and flags the fabricated id", () => {
    expect(codes(edit((o) => (o.claims[0].fuentes = ["F99"])))).toEqual([
      "FUENTE_DESCONOCIDA",
      "HECHO_SIN_FUENTE",
    ]);
  });

  it("a HECHO cannot be backed by another claim", () => {
    expect(codes(edit((o) => (o.claims[0].fuentes = ["C2"])))).toContain("HECHO_SIN_FUENTE");
  });

  it("rejects an INFERENCIA without base", () => {
    expect(codes(edit((o) => (o.claims[1].base = "  ")))).toEqual(["INFERENCIA_SIN_BASE"]);
  });

  it("rejects an INFERENCIA without any valid source or claim", () => {
    expect(codes(edit((o) => (o.claims[1].fuentes = [])))).toEqual(["INFERENCIA_SIN_FUENTE"]);
  });

  it("an INFERENCIA cannot cite itself", () => {
    expect(codes(edit((o) => (o.claims[1].fuentes = ["C2"])))).toEqual([
      "FUENTE_DESCONOCIDA",
      "INFERENCIA_SIN_FUENTE",
    ]);
  });

  it("a SUPUESTO needs no source but may not cite unknown ones", () => {
    expect(codes(edit((o) => (o.claims[2].fuentes = ["F1"])))).toEqual([]);
    expect(codes(edit((o) => (o.claims[2].fuentes = ["web"])))).toEqual(["FUENTE_DESCONOCIDA"]);
  });

  it("rejects an assigned criterion missing from both covered and gaps", () => {
    const r = validateSkillOutput(
      edit((o) => (o.criteriosCubiertos = ["CE1", "CE2"])),
      BRIEF,
      SOURCES,
    );
    expect(r.errors).toEqual([
      expect.objectContaining({ code: "CRITERIO_SIN_RESPUESTA", ref: "CE3" }),
    ]);
  });

  it("accepts a criterion declared as gap", () => {
    const o = edit((o) => {
      o.criteriosCubiertos = ["CE1", "CE2"];
      o.gaps = [{ criterio: "CE3", motivo: "Sin datos de disparadores" }];
    });
    expect(codes(o)).toEqual([]);
  });

  it("flags unknown criteria, covered+gap and duplicated claims", () => {
    const o = edit((o) => {
      o.criteriosCubiertos = ["CE1", "CE2", "CE3", "CE9"];
      o.gaps = [{ criterio: "CE3", motivo: "dudoso" }];
      o.claims.push({ ...o.claims[2] });
    });
    expect(codes(o).sort()).toEqual([
      "CLAIM_DUPLICADO",
      "CRITERIO_CUBIERTO_Y_GAP",
      "CRITERIO_DESCONOCIDO",
    ]);
  });
});
