// specs/bucle-visible D6, S8, S12: every field a strategy change may write, in words and with its type. Pure.
// The screens never show a raw key (`win_rate_target`): they ask fieldLabel. The review converts what the model writes
// (always text) to the field's type here, and refuses what does not fit instead of guessing.
import { POSITIONING_FIELDS } from "@/lib/setup-schema";
import { WRITABLE, type ChangeTable, type Value } from "@/lib/strategy-execute";

export type FieldType = "text" | "number" | "list" | "boolean";

const POSITIONING_LABELS = Object.fromEntries(POSITIONING_FIELDS.map(([k, l]) => [k, l]));

/** Keys of WRITABLE → label. strategy-labels.test.ts fails when a writable key has none. */
export const FIELD_LABELS: Record<ChangeTable, Record<string, string>> = {
  icp_profiles: {
    name: "Nombre del ICP",
    industries: "Sectores",
    company_size: "Tamaño de empresa",
    geography: "Geografía",
    countries: "Países",
    why_fit: "Por qué encaja",
    anti_icp: "Anti-ICP",
  },
  segments: {
    name: "Nombre del segmento",
    acv_min: "ACV mínimo",
    acv_max: "ACV máximo",
    win_rate_target: "Win rate objetivo",
    cac_target: "CAC objetivo",
    payback_months: "Payback objetivo (meses)",
    notes: "Notas del segmento",
  },
  positioning: POSITIONING_LABELS,
  products: {
    name: "Nombre del producto",
    description: "Descripción",
    price: "Precio",
    active: "Activo",
  },
};

export const FIELD_TYPES: Record<ChangeTable, Record<string, FieldType>> = {
  icp_profiles: {
    name: "text",
    industries: "text",
    company_size: "text",
    geography: "text",
    countries: "list",
    why_fit: "text",
    anti_icp: "text",
  },
  segments: {
    name: "text",
    acv_min: "number",
    acv_max: "number",
    win_rate_target: "number",
    cac_target: "number",
    payback_months: "number",
    notes: "text",
  },
  positioning: Object.fromEntries(WRITABLE.positioning.map((k) => [k, "text" as const])),
  products: { name: "text", description: "text", price: "number", active: "boolean" },
};

/** The block of Estrategia a table belongs to, in words («Cambiaste tu ICP…»). */
export const BLOCK_LABEL: Record<ChangeTable, string> = {
  icp_profiles: "ICP",
  segments: "Modelos de venta por segmento",
  positioning: "Posicionamiento",
  products: "Productos",
};

export const fieldLabel = (table: ChangeTable, key: string): string =>
  FIELD_LABELS[table]?.[key] ?? "Otro campo";

const isEmpty = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

/** A stored value as a person reads it; nothing is rounded, converted or estimated. */
export function shownValue(v: unknown): string {
  if (isEmpty(v)) return "Sin valor";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "boolean") return v ? "Sí" : "No";
  return String(v);
}

const NUMBER = /^-?\d+(,\d+|\.\d+)?$/;
/** «1.500» or «1,500»: thousands or decimals? Refused, like the amounts of tope-puesta-en-marcha D11. */
const AMBIGUOUS = /^-?\d+[.,]\d{3}$/;
const YES = ["true", "sí", "si", "yes"];
const NO = ["false", "no"];

/** S8: what the model wrote (text) as the field's type, or refused. */
export function convertField(
  table: ChangeTable,
  key: string,
  raw: string,
): { ok: true; value: Value } | { ok: false } {
  const type = FIELD_TYPES[table]?.[key];
  if (!type || !WRITABLE[table].includes(key) || typeof raw !== "string") return { ok: false };
  const text = raw.trim();
  if (!text) return { ok: false };
  if (type === "text") return { ok: true, value: text.slice(0, 2000) };
  if (type === "number") {
    const compact = text.replace(/\s/g, "");
    if (!NUMBER.test(compact) || AMBIGUOUS.test(compact)) return { ok: false };
    const n = Number(compact.replace(",", "."));
    return Number.isFinite(n) ? { ok: true, value: n } : { ok: false };
  }
  if (type === "boolean") {
    const t = text.toLowerCase();
    return YES.includes(t)
      ? { ok: true, value: true }
      : NO.includes(t)
        ? { ok: true, value: false }
        : { ok: false };
  }
  const list = text
    .split(/[;,]/)
    .map((x) => x.trim())
    .filter(Boolean);
  return list.length ? { ok: true, value: list } : { ok: false };
}

/** specs/bucle-visible D15 (3): «Temprano» below 10 records (evidence level low and medium). */
export const EARLY_BELOW = 10;
export const basedOn = (n: number) =>
  n < EARLY_BELOW ? `Temprano · basado en ${n} datos` : `Basado en ${n} datos`;

/** E10: the question before replacing a value someone wrote (S10). */
export function askOverwrite(
  table: ChangeTable,
  values: Record<string, unknown>,
  base: Record<string, unknown>,
) {
  return Object.keys(values)
    .map(
      (k) =>
        `Tu equipo escribió «${shownValue(base[k])}» en ${fieldLabel(table, k)}. ¿Lo sustituyes por «${shownValue(values[k])}»?`,
    )
    .join(" ");
}
