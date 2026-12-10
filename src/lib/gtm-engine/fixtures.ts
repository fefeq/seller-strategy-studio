// Synthetic, deterministic fixtures shared by the gtm-engine tests and the Stewart gate eval. No customer data.
import type { BriefGtm, SkillOutput } from "./contracts";

export const BRIEF: BriefGtm = {
  objetivo: "Abrir 20 oportunidades calificadas en clínicas veterinarias medianas en un trimestre",
  segmento: {
    nombre: "Clínicas veterinarias medianas",
    icp: "Clínicas de 5 a 30 empleados con agenda online en Uruguay y Argentina",
  },
  oferta: "Software de recordatorios y seguimiento de pacientes",
  restricciones: ["Sin llamadas en frío", "Máximo 200 contactos por semana"],
  criteriosExito: [
    { id: "CE1", texto: "ICP con criterios de calificación verificables" },
    { id: "CE2", texto: "Buying committee con dolor por rol" },
    { id: "CE3", texto: "Al menos un disparador de compra observable" },
  ],
};

export const SOURCES = ["F1", "F2", "F3"] as const;

/** A clean gtm-icp output: every rule passes. */
export function cleanIcpOutput(): SkillOutput {
  return {
    skill: "gtm-icp",
    claims: [
      {
        id: "C1",
        tipo: "HECHO",
        texto: "El 60% de los clientes ganados tiene entre 8 y 25 empleados",
        fuentes: ["F1"],
      },
      {
        id: "C2",
        tipo: "INFERENCIA",
        texto: "Las clínicas que abren una segunda sede compran antes",
        fuentes: ["F2", "C1"],
        base: "Los cierres rápidos de F2 coinciden con aperturas de sede en el mismo trimestre",
      },
      { id: "C3", tipo: "SUPUESTO", texto: "El dueño veterinario es quien firma", fuentes: [] },
    ],
    criteriosCubiertos: ["CE1", "CE2", "CE3"],
    gaps: [],
    artefactos: [
      {
        tipo: "icp",
        titulo: "ICP clínicas medianas",
        contenido: "5-30 empleados, agenda online, UY/AR",
      },
      {
        tipo: "buying-committee",
        titulo: "Comité de compra",
        contenido: "Dueño (decide), recepción (usa)",
      },
    ],
  };
}
