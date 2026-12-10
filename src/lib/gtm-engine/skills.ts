// GTM Engine v2 — typed skill catalogue (first three skills, inspired by ericosiu/ai-marketing-skills).
// A skill is data: the inputs it needs from the brief, the framework checklist a reviewer walks through and the
// output contract (required artifacts and claim rules) that checkSkillContract enforces on top of contracts.ts.
import type { BriefGtm, ClaimType, SkillOutput } from "./contracts";

export const SKILL_IDS = ["gtm-icp", "gtm-mensaje", "gtm-campana"] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillInput {
  /** Brief field (or extra context key) the skill reads. */
  key: string;
  descripcion: string;
  requerido: boolean;
}

export interface ChecklistItem {
  id: string;
  item: string;
}

export interface SkillOutputContract {
  /** Artifact types (artefactos[].tipo) that must be present. */
  artefactosRequeridos: readonly string[];
  /** Minimum number of claims of type HECHO backed by sources. */
  minHechos: number;
  tiposClaimPermitidos: readonly ClaimType[];
}

export interface SkillDefinition {
  id: SkillId;
  nombre: string;
  descripcion: string;
  inputs: readonly SkillInput[];
  checklist: readonly ChecklistItem[];
  salida: SkillOutputContract;
}

const BRIEF_INPUTS: readonly SkillInput[] = [
  { key: "objetivo", descripcion: "Objetivo GTM del brief", requerido: true },
  { key: "segmento", descripcion: "Segmento e ICP de partida", requerido: true },
  { key: "oferta", descripcion: "Oferta que se lleva al mercado", requerido: true },
  {
    key: "restricciones",
    descripcion: "Restricciones (presupuesto, canales, legales)",
    requerido: false,
  },
  { key: "criteriosExito", descripcion: "Criterios de éxito CE1, CE2…", requerido: true },
];

const ALL_CLAIMS: readonly ClaimType[] = ["HECHO", "INFERENCIA", "SUPUESTO"];

export const SKILLS: Readonly<Record<SkillId, SkillDefinition>> = {
  "gtm-icp": {
    id: "gtm-icp",
    nombre: "ICP y buying committee",
    descripcion:
      "Define el perfil de cliente ideal con criterios de calificación y el comité de compra por rol.",
    inputs: [
      ...BRIEF_INPUTS,
      {
        key: "clientesActuales",
        descripcion: "Clientes ganados y perdidos de referencia",
        requerido: false,
      },
    ],
    checklist: [
      { id: "ICP-1", item: "Firmográficos verificables (industria, tamaño, geografía) con fuente" },
      { id: "ICP-2", item: "Disparadores de compra (trigger events) observables" },
      { id: "ICP-3", item: "Criterios de descalificación explícitos" },
      {
        id: "ICP-4",
        item: "Buying committee: decisor, campeón, usuario, bloqueador y su dolor por rol",
      },
      { id: "ICP-5", item: "Supuestos marcados como SUPUESTO, no como HECHO" },
    ],
    salida: {
      artefactosRequeridos: ["icp", "buying-committee"],
      minHechos: 1,
      tiposClaimPermitidos: ALL_CLAIMS,
    },
  },
  "gtm-mensaje": {
    id: "gtm-mensaje",
    nombre: "Posicionamiento competitivo y mensajería",
    descripcion:
      "Posiciona la oferta frente a alternativas y la baja a mensajes por rol del comité.",
    inputs: [
      ...BRIEF_INPUTS,
      {
        key: "competidores",
        descripcion: "Alternativas reales del comprador (incluido no hacer nada)",
        requerido: true,
      },
      { key: "icp", descripcion: "Salida aprobada de gtm-icp", requerido: true },
    ],
    checklist: [
      { id: "MSG-1", item: "Alternativas competitivas, incluido el statu quo" },
      { id: "MSG-2", item: "Atributos únicos ligados a valor para el ICP" },
      { id: "MSG-3", item: "Prueba (dato, caso, demo) por cada promesa" },
      { id: "MSG-4", item: "Mensaje por rol del buying committee" },
      { id: "MSG-5", item: "Sin superlativos ni afirmaciones comparativas sin fuente" },
    ],
    salida: {
      artefactosRequeridos: ["posicionamiento", "mensajes-por-rol"],
      minHechos: 1,
      tiposClaimPermitidos: ALL_CLAIMS,
    },
  },
  "gtm-campana": {
    id: "gtm-campana",
    nombre: "Secuencia outbound multitoque",
    descripcion:
      "Diseña una secuencia outbound multicanal con cadencia, ángulo por toque y métricas de corte.",
    inputs: [
      ...BRIEF_INPUTS,
      { key: "mensajes", descripcion: "Salida aprobada de gtm-mensaje", requerido: true },
      {
        key: "canales",
        descripcion: "Canales disponibles (email, LinkedIn, llamada)",
        requerido: true,
      },
    ],
    checklist: [
      { id: "CMP-1", item: "Entre 4 y 8 toques con día y canal" },
      { id: "CMP-2", item: "Un ángulo distinto por toque (no repetir el pitch)" },
      { id: "CMP-3", item: "CTA de baja fricción y salida (break-up) al final" },
      { id: "CMP-4", item: "Métricas de corte por paso (respuesta, reunión) ligadas a los CE" },
      { id: "CMP-5", item: "Respeta las restricciones del brief (canales, volumen, legales)" },
    ],
    salida: {
      artefactosRequeridos: ["secuencia"],
      minHechos: 0,
      tiposClaimPermitidos: ALL_CLAIMS,
    },
  },
};

export function getSkill(id: string): SkillDefinition | null {
  return (SKILL_IDS as readonly string[]).includes(id) ? SKILLS[id as SkillId] : null;
}

/** Required brief inputs the skill would run without (only fields of BriefGtm are checked here). */
export function missingBriefInputs(skill: SkillDefinition, brief: Partial<BriefGtm>): string[] {
  return skill.inputs
    .filter((input) => input.requerido && input.key in BRIEF_FIELD_KEYS)
    .filter((input) => {
      const value = brief[input.key as keyof BriefGtm];
      return value === undefined || (Array.isArray(value) && value.length === 0);
    })
    .map((input) => input.key);
}

const BRIEF_FIELD_KEYS = {
  objetivo: 1,
  segmento: 1,
  oferta: 1,
  restricciones: 1,
  criteriosExito: 1,
} as const;

export type SkillContractCode =
  | "SKILL_DESCONOCIDO"
  | "SKILL_EQUIVOCADO"
  | "ARTEFACTO_FALTANTE"
  | "HECHOS_INSUFICIENTES"
  | "TIPO_CLAIM_NO_PERMITIDO";

export interface SkillContractError {
  code: SkillContractCode;
  ref: string;
  message: string;
}

/** Skill-specific output contract (artifacts, minimum facts, allowed claim types). Assumes a schema-valid output. */
export function checkSkillContract(
  skill: SkillDefinition,
  output: SkillOutput,
): SkillContractError[] {
  const errors: SkillContractError[] = [];
  if (output.skill !== skill.id)
    errors.push({
      code: "SKILL_EQUIVOCADO",
      ref: output.skill,
      message: `La salida dice ser de «${output.skill}» pero se evalúa como ${skill.id}.`,
    });
  const tipos = new Set(output.artefactos.map((a) => a.tipo));
  for (const required of skill.salida.artefactosRequeridos)
    if (!tipos.has(required))
      errors.push({
        code: "ARTEFACTO_FALTANTE",
        ref: required,
        message: `Falta el artefacto «${required}».`,
      });
  const hechos = output.claims.filter((c) => c.tipo === "HECHO").length;
  if (hechos < skill.salida.minHechos)
    errors.push({
      code: "HECHOS_INSUFICIENTES",
      ref: skill.id,
      message: `Se esperan al menos ${skill.salida.minHechos} HECHO(s) con fuente y hay ${hechos}.`,
    });
  for (const claim of output.claims)
    if (!skill.salida.tiposClaimPermitidos.includes(claim.tipo))
      errors.push({
        code: "TIPO_CLAIM_NO_PERMITIDO",
        ref: claim.id,
        message: `${skill.id} no admite claims de tipo ${claim.tipo}.`,
      });
  return errors;
}
