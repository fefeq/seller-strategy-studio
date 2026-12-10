// GTM Engine v2 — verifiable contract between a brief and a skill's output (Stewart pattern).
// Pure and UI-free: the schemas describe the shapes, validateSkillOutput applies the deterministic rules that a
// schema alone cannot express (sources must exist, inferences need a basis, every assigned criterion is answered).
import { z } from "zod";

const text = z.string().trim().min(1);

/** Success criteria are numbered CE1, CE2… so findings and outputs can point at them unambiguously. */
export const CriterionIdSchema = z
  .string()
  .regex(/^CE[1-9]\d*$/, "El criterio debe tener la forma CE1, CE2…");
export type CriterionId = z.infer<typeof CriterionIdSchema>;

export const SuccessCriterionSchema = z.object({ id: CriterionIdSchema, texto: text });
export type SuccessCriterion = z.infer<typeof SuccessCriterionSchema>;

export const BriefGtmSchema = z
  .object({
    objetivo: text,
    segmento: z.object({ nombre: text, icp: text }),
    oferta: text,
    restricciones: z.array(text).default([]),
    criteriosExito: z.array(SuccessCriterionSchema).min(1),
  })
  .superRefine((brief, ctx) => {
    const seen = new Set<string>();
    brief.criteriosExito.forEach((c, i) => {
      if (seen.has(c.id))
        ctx.addIssue({
          code: "custom",
          path: ["criteriosExito", i, "id"],
          message: `Criterio duplicado: ${c.id}`,
        });
      seen.add(c.id);
    });
  });
export type BriefGtm = z.infer<typeof BriefGtmSchema>;

export const CLAIM_TYPES = ["HECHO", "INFERENCIA", "SUPUESTO"] as const;
export const ClaimTypeSchema = z.enum(CLAIM_TYPES);
export type ClaimType = z.infer<typeof ClaimTypeSchema>;

export const ClaimSchema = z.object({
  id: text,
  tipo: ClaimTypeSchema,
  texto: text,
  /** Source ids (from the brief's evidence) or, for an INFERENCIA, ids of other claims in the same output. */
  fuentes: z.array(text).default([]),
  /** Reasoning that turns the sources into the inference. Required for INFERENCIA. */
  base: z.string().optional(),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const GapSchema = z.object({ criterio: CriterionIdSchema, motivo: text });
export type Gap = z.infer<typeof GapSchema>;

export const ArtifactSchema = z.object({ tipo: text, titulo: text, contenido: text });
export type Artifact = z.infer<typeof ArtifactSchema>;

export const SkillOutputSchema = z.object({
  skill: text,
  claims: z.array(ClaimSchema),
  criteriosCubiertos: z.array(CriterionIdSchema),
  gaps: z.array(GapSchema).default([]),
  artefactos: z.array(ArtifactSchema).default([]),
});
export type SkillOutput = z.infer<typeof SkillOutputSchema>;

export const VALIDATION_CODES = [
  "SCHEMA",
  "CLAIM_DUPLICADO",
  "HECHO_SIN_FUENTE",
  "INFERENCIA_SIN_BASE",
  "INFERENCIA_SIN_FUENTE",
  "FUENTE_DESCONOCIDA",
  "CRITERIO_SIN_RESPUESTA",
  "CRITERIO_DESCONOCIDO",
  "CRITERIO_CUBIERTO_Y_GAP",
] as const;
export type ValidationCode = (typeof VALIDATION_CODES)[number];

export interface ValidationError {
  code: ValidationCode;
  /** Claim id, criterion id or schema path the error points at. */
  ref: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; output: SkillOutput; errors: [] }
  | { ok: false; output: SkillOutput | null; errors: ValidationError[] };

/**
 * Deterministic contract check. Rejects: a HECHO without a known source, an INFERENCIA without basis or
 * without a valid source (known source or another claim), any unknown source id (fabricated citation), and any
 * criterion of the brief that is neither in criteriosCubiertos nor in gaps.
 */
export function validateSkillOutput(
  output: unknown,
  brief: BriefGtm,
  knownSourceIds: Iterable<string>,
): ValidationResult {
  const parsed = SkillOutputSchema.safeParse(output);
  if (!parsed.success) {
    return {
      ok: false,
      output: null,
      errors: parsed.error.issues.map((issue) => ({
        code: "SCHEMA",
        ref: issue.path.join(".") || "(raíz)",
        message: issue.message,
      })),
    };
  }
  const out = parsed.data;
  const sources = new Set(knownSourceIds);
  const claimIds = new Set<string>();
  const errors: ValidationError[] = [];

  for (const claim of out.claims) {
    if (claimIds.has(claim.id))
      errors.push({
        code: "CLAIM_DUPLICADO",
        ref: claim.id,
        message: `El claim ${claim.id} está repetido.`,
      });
    claimIds.add(claim.id);
  }

  for (const claim of out.claims) {
    const allowsClaimRefs = claim.tipo === "INFERENCIA";
    const isValidRef = (ref: string) =>
      sources.has(ref) || (allowsClaimRefs && ref !== claim.id && claimIds.has(ref));
    const unknown = claim.fuentes.filter((f) => !isValidRef(f));
    for (const f of unknown)
      errors.push({
        code: "FUENTE_DESCONOCIDA",
        ref: claim.id,
        message: `El claim ${claim.id} cita «${f}», que no es una fuente conocida.`,
      });
    const valid = claim.fuentes.length - unknown.length;

    if (claim.tipo === "HECHO" && valid === 0)
      errors.push({
        code: "HECHO_SIN_FUENTE",
        ref: claim.id,
        message: `El claim ${claim.id} es un HECHO sin ninguna fuente válida.`,
      });
    if (claim.tipo === "INFERENCIA") {
      if (!claim.base?.trim())
        errors.push({
          code: "INFERENCIA_SIN_BASE",
          ref: claim.id,
          message: `La inferencia ${claim.id} no explica su base.`,
        });
      if (valid === 0)
        errors.push({
          code: "INFERENCIA_SIN_FUENTE",
          ref: claim.id,
          message: `La inferencia ${claim.id} no se apoya en ninguna fuente ni claim válido.`,
        });
    }
  }

  const assigned = new Set(brief.criteriosExito.map((c) => c.id));
  const covered = new Set(out.criteriosCubiertos);
  const gaps = new Set(out.gaps.map((g) => g.criterio));
  for (const id of new Set([...covered, ...gaps])) {
    if (!assigned.has(id))
      errors.push({
        code: "CRITERIO_DESCONOCIDO",
        ref: id,
        message: `${id} no es un criterio de éxito del brief.`,
      });
    if (covered.has(id) && gaps.has(id))
      errors.push({
        code: "CRITERIO_CUBIERTO_Y_GAP",
        ref: id,
        message: `${id} figura a la vez como cubierto y como gap.`,
      });
  }
  for (const id of assigned) {
    if (!covered.has(id) && !gaps.has(id))
      errors.push({
        code: "CRITERIO_SIN_RESPUESTA",
        ref: id,
        message: `${id} no está cubierto ni declarado como gap.`,
      });
  }

  return errors.length === 0
    ? { ok: true, output: out, errors: [] }
    : { ok: false, output: out, errors };
}
