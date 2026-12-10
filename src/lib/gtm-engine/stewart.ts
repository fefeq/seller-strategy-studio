// GTM Engine v2 — Stewart Quality Gate. Findings are structured (severity, type, non-empty evidence and action)
// and the verdict is computed, never chosen: any open BLOCKER or MAJOR returns the work; MINORs never do.
// reviewSkillOutput turns the deterministic contract checks into findings and merges findings from an adversarial
// reviewer (e.g. a model), which must pass the same schema, so a reviewer cannot approve or return by fiat.
import { z } from "zod";
import { validateSkillOutput, type BriefGtm, type ValidationCode } from "./contracts";
import { checkSkillContract, type SkillContractCode, type SkillDefinition } from "./skills";

export const SEVERITIES = ["BLOCKER", "MAJOR", "MINOR"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const FINDING_TYPES = [
  "CONTRATO",
  "FUENTE",
  "INFERENCIA",
  "COBERTURA",
  "ARTEFACTO",
  "FRAMEWORK",
  "CONSISTENCIA",
] as const;
export type FindingType = (typeof FINDING_TYPES)[number];

export const FindingSchema = z.object({
  id: z.string().trim().min(1),
  severidad: z.enum(SEVERITIES),
  tipo: z.enum(FINDING_TYPES),
  evidencia: z.string().trim().min(1, "La evidencia no puede estar vacía"),
  accion: z.string().trim().min(1, "La acción no puede estar vacía"),
  estado: z.enum(["ABIERTO", "RESUELTO"]).default("ABIERTO"),
});
export type Finding = z.infer<typeof FindingSchema>;

export type Verdict = "APROBADO" | "DEVUELTO";

export interface ReviewVerdict {
  veredicto: Verdict;
  abiertos: Record<Severity, number>;
}

/** Deterministic verdict: any open BLOCKER or MAJOR → DEVUELTO; otherwise APROBADO (MINOR never returns). */
export function computeReviewVerdict(findings: readonly Finding[]): ReviewVerdict {
  const abiertos: Record<Severity, number> = { BLOCKER: 0, MAJOR: 0, MINOR: 0 };
  for (const f of findings) if (f.estado === "ABIERTO") abiertos[f.severidad] += 1;
  return { veredicto: abiertos.BLOCKER + abiertos.MAJOR > 0 ? "DEVUELTO" : "APROBADO", abiertos };
}

type RuleCode = ValidationCode | SkillContractCode;

const RULES: Record<RuleCode, { severidad: Severity; tipo: FindingType; accion: string }> = {
  SCHEMA: {
    severidad: "BLOCKER",
    tipo: "CONTRATO",
    accion: "Devolver la salida con la forma de SkillOutput.",
  },
  CLAIM_DUPLICADO: {
    severidad: "MAJOR",
    tipo: "CONSISTENCIA",
    accion: "Dar a cada claim un id único.",
  },
  HECHO_SIN_FUENTE: {
    severidad: "BLOCKER",
    tipo: "FUENTE",
    accion: "Citar una fuente conocida o reclasificar el claim como SUPUESTO.",
  },
  INFERENCIA_SIN_BASE: {
    severidad: "MAJOR",
    tipo: "INFERENCIA",
    accion: "Explicar en «base» cómo las fuentes llevan a la inferencia.",
  },
  INFERENCIA_SIN_FUENTE: {
    severidad: "MAJOR",
    tipo: "INFERENCIA",
    accion: "Apoyar la inferencia en fuentes o claims válidos, o reclasificarla como SUPUESTO.",
  },
  FUENTE_DESCONOCIDA: {
    severidad: "BLOCKER",
    tipo: "FUENTE",
    accion: "Quitar la cita inventada o reemplazarla por una fuente del brief.",
  },
  CRITERIO_SIN_RESPUESTA: {
    severidad: "MAJOR",
    tipo: "COBERTURA",
    accion: "Cubrir el criterio o declararlo como gap con su motivo.",
  },
  CRITERIO_DESCONOCIDO: {
    severidad: "MINOR",
    tipo: "COBERTURA",
    accion: "Usar sólo los criterios de éxito del brief.",
  },
  CRITERIO_CUBIERTO_Y_GAP: {
    severidad: "MAJOR",
    tipo: "CONSISTENCIA",
    accion: "Decidir si el criterio está cubierto o es un gap, no ambos.",
  },
  SKILL_DESCONOCIDO: {
    severidad: "BLOCKER",
    tipo: "CONTRATO",
    accion: "Evaluar con un skill del catálogo.",
  },
  SKILL_EQUIVOCADO: {
    severidad: "BLOCKER",
    tipo: "CONTRATO",
    accion: "Evaluar la salida con su propio skill.",
  },
  ARTEFACTO_FALTANTE: {
    severidad: "MAJOR",
    tipo: "ARTEFACTO",
    accion: "Entregar el artefacto que exige el contrato del skill.",
  },
  HECHOS_INSUFICIENTES: {
    severidad: "MAJOR",
    tipo: "FUENTE",
    accion: "Respaldar la salida con al menos los HECHOS con fuente que pide el skill.",
  },
  TIPO_CLAIM_NO_PERMITIDO: {
    severidad: "MAJOR",
    tipo: "CONTRATO",
    accion: "Usar sólo los tipos de claim que admite el skill.",
  },
};

export interface ReviewInput {
  output: unknown;
  brief: BriefGtm;
  knownSourceIds: Iterable<string>;
  skill: SkillDefinition;
  /** Findings from an adversarial reviewer; each must satisfy FindingSchema or the review rejects it. */
  extraFindings?: readonly unknown[];
}

export interface Review extends ReviewVerdict {
  findings: Finding[];
  /** Adversarial findings dropped because they lacked evidence/action or had an invalid shape. */
  rechazados: { index: number; motivo: string }[];
}

function ruleFinding(code: RuleCode, ref: string, message: string, n: number): Finding {
  const rule = RULES[code];
  return {
    id: `S-${String(n).padStart(3, "0")}`,
    severidad: rule.severidad,
    tipo: rule.tipo,
    evidencia: `[${code}] ${ref}: ${message}`,
    accion: rule.accion,
    estado: "ABIERTO",
  };
}

/** Stewart gate over one skill output: deterministic contract findings + validated adversarial findings. */
export function reviewSkillOutput(input: ReviewInput): Review {
  const validation = validateSkillOutput(input.output, input.brief, input.knownSourceIds);
  const raw: { code: RuleCode; ref: string; message: string }[] = [...validation.errors];
  if (validation.output) raw.push(...checkSkillContract(input.skill, validation.output));

  const findings = raw.map((e, i) => ruleFinding(e.code, e.ref, e.message, i + 1));

  // Declared gaps are honest and never return the work, but they stay visible to the reader.
  for (const gap of validation.output?.gaps ?? [])
    findings.push({
      id: `S-${String(findings.length + 1).padStart(3, "0")}`,
      severidad: "MINOR",
      tipo: "COBERTURA",
      evidencia: `${gap.criterio} declarado como gap: ${gap.motivo}`,
      accion: "Conseguir la información que falta para cubrirlo en la próxima iteración.",
      estado: "ABIERTO",
    });

  const rechazados: Review["rechazados"] = [];
  (input.extraFindings ?? []).forEach((candidate, index) => {
    const parsed = FindingSchema.safeParse(candidate);
    if (parsed.success) findings.push(parsed.data);
    else rechazados.push({ index, motivo: parsed.error.issues.map((i) => i.message).join("; ") });
  });

  return { ...computeReviewVerdict(findings), findings, rechazados };
}
