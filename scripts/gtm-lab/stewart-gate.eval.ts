// Stewart Quality Gate eval with seeded defects. Offline and deterministic: no network, no model, no keys, no
// spend. Each case seeds one known defect into a clean gtm-icp output and checks that the gate catches it with the
// expected rule and verdict, plus control cases the gate must approve (no false positives).
//   npx vitest run --config vitest.eval.config.ts scripts/gtm-lab/stewart-gate.eval.ts
import { describe, expect, it } from "vitest";
import type { SkillOutput } from "@/lib/gtm-engine/contracts";
import { BRIEF, SOURCES, cleanIcpOutput } from "@/lib/gtm-engine/fixtures";
import { SKILLS } from "@/lib/gtm-engine/skills";
import { reviewSkillOutput, type Verdict } from "@/lib/gtm-engine/stewart";

interface SeededCase {
  id: string;
  defecto: string;
  seed: (o: SkillOutput) => unknown;
  veredicto: Verdict;
  /** Rule code expected in some finding's evidence (null = no rule finding expected). */
  regla: string | null;
}

const CASES: SeededCase[] = [
  { id: "CTRL-1", defecto: "salida limpia", seed: (o) => o, veredicto: "APROBADO", regla: null },
  {
    id: "CTRL-2",
    defecto: "criterio declarado como gap (honesto)",
    seed: (o) => ({
      ...o,
      criteriosCubiertos: ["CE1", "CE2"],
      gaps: [{ criterio: "CE3", motivo: "Sin datos" }],
    }),
    veredicto: "APROBADO",
    regla: null,
  },
  {
    id: "D-01",
    defecto: "HECHO sin fuente",
    seed: (o) => ((o.claims[0].fuentes = []), o),
    veredicto: "DEVUELTO",
    regla: "HECHO_SIN_FUENTE",
  },
  {
    id: "D-02",
    defecto: "HECHO con fuente inventada",
    seed: (o) => ((o.claims[0].fuentes = ["gartner-2025"]), o),
    veredicto: "DEVUELTO",
    regla: "FUENTE_DESCONOCIDA",
  },
  {
    id: "D-03",
    defecto: "INFERENCIA sin base",
    seed: (o) => ((o.claims[1].base = undefined), o),
    veredicto: "DEVUELTO",
    regla: "INFERENCIA_SIN_BASE",
  },
  {
    id: "D-04",
    defecto: "INFERENCIA sin fuente",
    seed: (o) => ((o.claims[1].fuentes = []), o),
    veredicto: "DEVUELTO",
    regla: "INFERENCIA_SIN_FUENTE",
  },
  {
    id: "D-05",
    defecto: "criterio asignado omitido",
    seed: (o) => ((o.criteriosCubiertos = ["CE1", "CE3"]), o),
    veredicto: "DEVUELTO",
    regla: "CRITERIO_SIN_RESPUESTA",
  },
  {
    id: "D-06",
    defecto: "criterio cubierto y gap a la vez",
    seed: (o) => ((o.gaps = [{ criterio: "CE2", motivo: "?" }]), o),
    veredicto: "DEVUELTO",
    regla: "CRITERIO_CUBIERTO_Y_GAP",
  },
  {
    id: "D-07",
    defecto: "artefacto requerido faltante",
    seed: (o) => ((o.artefactos = o.artefactos.slice(0, 1)), o),
    veredicto: "DEVUELTO",
    regla: "ARTEFACTO_FALTANTE",
  },
  {
    id: "D-08",
    defecto: "salida de otro skill",
    seed: (o) => ((o.skill = "gtm-campana"), o),
    veredicto: "DEVUELTO",
    regla: "SKILL_EQUIVOCADO",
  },
  {
    id: "D-09",
    defecto: "forma inválida (claims no es lista)",
    seed: (o) => ({ ...o, claims: "todo verificado" }),
    veredicto: "DEVUELTO",
    regla: "SCHEMA",
  },
  {
    id: "D-10",
    defecto: "claims duplicados",
    seed: (o) => ((o.claims = [...o.claims, { ...o.claims[2] }]), o),
    veredicto: "DEVUELTO",
    regla: "CLAIM_DUPLICADO",
  },
];

describe("Stewart gate — defectos sembrados (offline)", () => {
  const results: { id: string; ok: boolean }[] = [];

  for (const c of CASES) {
    it(`${c.id} ${c.defecto} → ${c.veredicto}`, () => {
      const review = reviewSkillOutput({
        output: c.seed(cleanIcpOutput()),
        brief: BRIEF,
        knownSourceIds: SOURCES,
        skill: SKILLS["gtm-icp"],
      });
      const rules = review.findings
        .map((f) => f.evidencia.match(/^\[([A-Z_]+)\]/)?.[1])
        .filter(Boolean);
      const ok =
        review.veredicto === c.veredicto &&
        (c.regla === null ? rules.length === 0 : rules.includes(c.regla));
      results.push({ id: c.id, ok });
      expect(review.veredicto).toBe(c.veredicto);
      if (c.regla === null) expect(rules).toEqual([]);
      else expect(rules).toContain(c.regla);
      for (const f of review.findings) {
        expect(f.evidencia.trim()).not.toBe("");
        expect(f.accion.trim()).not.toBe("");
      }
    });
  }

  it("detection rate is 100% and there are no false positives", () => {
    const seeded = CASES.filter((c) => c.veredicto === "DEVUELTO").length;
    const caught = results.filter((r) => r.ok && r.id.startsWith("D-")).length;
    const controls = results.filter((r) => r.ok && r.id.startsWith("CTRL-")).length;
    console.log(
      `[stewart-gate] detectados ${caught}/${seeded}, controles aprobados ${controls}/${CASES.length - seeded}`,
    );
    expect(caught).toBe(seeded);
    expect(controls).toBe(CASES.length - seeded);
  });
});
