// Strict JSON schema the AI must follow when proposing a GTM setup, and the pure
// mapping from that proposal to agent tool calls (so applying it reuses the registry).
import { icpExamples } from "@/lib/icp-examples";
import { BILLING_SUFFIX, type Billing } from "@/lib/deal-lines";

const str = { type: ["string", "null"] };
const num = { type: ["number", "null"] };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/** The positioning fields the AI proposes, in the order they are read in the review. */
export const POSITIONING_KEYS = [
  "best_customers",
  "alternatives",
  "differentiation",
  "value",
  "trend",
  "product_name",
  "target_customer",
  "need",
  "category",
  "key_benefit",
  "competitive_alternative",
  "differentiator",
  "one_liner",
  "short_pitch",
  "elevator_pitch",
  "tagline",
] as const;

export const SETUP_EXTRACTION_SCHEMA = obj({
  summary: { type: "string" },
  currency: str,
  quarter_quota: num,
  positioning: obj(Object.fromEntries(POSITIONING_KEYS.map((k) => [k, str]))),
  segments: {
    type: "array",
    items: obj({
      name: { type: "string" },
      priority: num,
      notes: str,
      acv_min: num,
      acv_max: num,
      motion: { type: "string", enum: ["plg", "inside", "field", "strategic"] },
      win_rate_target: num,
      ae_quota: num,
      gross_margin_pct: num,
    }),
  },
  icps: {
    type: "array",
    items: obj({
      name: { type: "string" },
      industries: str,
      company_size: str,
      geography: str,
      why_fit: str,
      anti_icp: str,
    }),
  },
  pillars: {
    type: "array",
    items: obj({ title: { type: "string" }, pain: str, message: str, proof: str }),
  },
  target_accounts: {
    type: "array",
    items: obj({ name: { type: "string" }, domain: str, why: str }),
  },
  // onboarding-v3 D12: up to four business lines read from the sources; acv null when no source gives it.
  business_lines: {
    type: "array",
    items: obj({
      name: { type: "string" },
      model: { type: "string", enum: ["b2b", "b2c", "marketplace"] },
      acv: num,
      friction: { type: "string", enum: ["self_serve", "committee"] },
      stage: { type: "string", enum: ["idea", "early", "scale"] },
      source: str,
    }),
  },
  // onboarding-v2 D9: products with a price only when a source gives it (same call, no extra spend).
  products: {
    type: "array",
    items: obj({
      name: { type: "string" },
      description: str,
      price: num,
      billing: { type: ["string", "null"], enum: ["monthly", "annual", "one_off", null] },
      source: str,
    }),
  },
  questions: { type: "array", items: { type: "string" } },
  // Where each strategy block comes from and how sure the AI is (shown on the onboarding block review).
  basis: {
    type: "array",
    items: obj({
      block: {
        type: "string",
        enum: ["company", "icp", "segments", "positioning", "messages", "goals", "products"],
      },
      level: { type: "string", enum: ["confirmed", "inferred", "assumed"] },
      source: str,
    }),
  },
});

export type SetupProposal = {
  summary: string;
  currency: string | null;
  /** New ACV to close this quarter, when the sources say it. */
  quarter_quota?: number | null;
  positioning: Record<string, string | null>;
  segments: {
    name: string;
    priority?: number | null;
    notes?: string | null;
    acv_min: number | null;
    acv_max: number | null;
    motion: string;
    win_rate_target: number | null;
    ae_quota: number | null;
    gross_margin_pct?: number | null;
  }[];
  icps: {
    name: string;
    industries: string | null;
    company_size: string | null;
    geography: string | null;
    why_fit: string | null;
    anti_icp: string | null;
  }[];
  pillars: { title: string; pain: string | null; message: string | null; proof: string | null }[];
  target_accounts: { name: string; domain: string | null; why: string | null }[];
  /** Up to four business lines read from the sources (D12); older proposals have none. */
  business_lines?: ProposedLine[];
  /** Products read from the sources (onboarding-v2); older proposals have none. */
  products?: ProposedProduct[];
  questions: string[];
  basis?: { block: string; level: "confirmed" | "inferred" | "assumed"; source: string | null }[];
};

/** A proposal with nothing in it: «Seguir sin lectura» after a failed reading (onboarding-v2 D19). */
export const EMPTY_PROPOSAL: SetupProposal = {
  summary: "",
  currency: null,
  quarter_quota: null,
  positioning: {},
  segments: [],
  icps: [],
  pillars: [],
  target_accounts: [],
  questions: [],
};

export type ProposedProduct = {
  name: string;
  description: string | null;
  price: number | null;
  billing: "monthly" | "annual" | "one_off" | null;
  source: string | null;
};

/** A business line the reading proposes: the ticket only when a source gives it (never a default number, P7). */
export type ProposedLine = {
  name: string;
  model: "b2b" | "b2c" | "marketplace";
  acv: number | null;
  friction: "self_serve" | "committee";
  stage: "idea" | "early" | "scale";
  source: string | null;
};

export type ProposalItem = {
  key: string;
  group: string;
  label: string;
  detail: string;
  tool: string;
  args: Record<string, unknown>;
  /** Where a figure of this item comes from, when a source gives it (products). */
  source?: string;
};

export const FIELD_LABELS: Record<string, string> = {
  best_customers: "Mejores clientes",
  alternatives: "Alternativas",
  differentiation: "Diferenciación",
  value: "Valor",
  trend: "Tendencia",
  product_name: "Producto",
  target_customer: "Cliente objetivo",
  need: "Necesidad",
  category: "Categoría",
  key_benefit: "Beneficio clave",
  competitive_alternative: "Alternativa competitiva",
  differentiator: "Diferenciador",
  one_liner: "Frase de una línea",
  short_pitch: "Pitch corto",
  elevator_pitch: "Elevator pitch",
  tagline: "Tagline",
  name: "Nombre",
  acv_min: "ACV mín.",
  acv_max: "ACV máx.",
  priority: "Prioridad",
  notes: "Nota",
  motion: "Modelo de venta",
  win_rate_target: "Win rate objetivo %",
  ae_quota: "Cuota anual AE",
  gross_margin_pct: "Margen bruto %",
  industries: "Sectores",
  company_size: "Tamaño",
  geography: "Geografía",
  why_fit: "Por qué encaja",
  anti_icp: "Anti-ICP",
  title: "Título",
  pain: "Dolor",
  message: "Mensaje",
  proof: "Prueba",
  domain: "Dominio",
  currency: "Moneda",
  description: "Descripción",
  price: "Precio",
  billing: "Cobro",
};

const clean = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ""));

/**
 * F-009 (specs/uat-fede-1): pairs of positioning fields that say the same thing. The first one is dropped when its
 * pair has a value, so the review shows (and saves) one «Cliente objetivo» and one «Diferenciador».
 */
export const POSITIONING_DUPLICATES: Record<string, string> = {
  best_customers: "target_customer",
  differentiation: "differentiator",
};

/** The positioning of a proposal without empty values nor the duplicated half of a pair. */
export function positioningFields(pos: Record<string, unknown>): Record<string, string> {
  const fields = clean(pos) as Record<string, string>;
  for (const [dup, keep] of Object.entries(POSITIONING_DUPLICATES))
    if (fields[keep] != null && fields[dup] != null) delete fields[dup];
  return fields;
}

/** One line per field, «Campo: valor», in the order of the schema (F-009: readable, never a run-on block). */
export function positioningLines(
  fields: Record<string, unknown>,
): { key: string; label: string; value: string }[] {
  const order: readonly string[] = POSITIONING_KEYS;
  return Object.entries(positioningFields(fields))
    .sort(([a], [b]) => {
      const i = order.indexOf(a);
      const j = order.indexOf(b);
      return (i < 0 ? order.length : i) - (j < 0 ? order.length : j);
    })
    .map(([key, value]) => ({ key, label: FIELD_LABELS[key] ?? key, value: String(value) }));
}

/** Turns a proposal into reviewable items, each mapped to one tool call. Existing segments are updated by name. */
export function proposalItems(
  p: SetupProposal,
  existingSegments: { id: string; name: string }[],
  currentCurrency: string | null,
): ProposalItem[] {
  const items: ProposalItem[] = [];
  if (p.currency && /^[A-Z]{3}$/.test(p.currency) && p.currency !== currentCurrency) {
    items.push({
      key: "currency",
      group: "Empresa",
      label: `Moneda: ${p.currency}`,
      detail: "Solo reetiqueta importes",
      tool: "set_currency",
      args: { currency: p.currency },
    });
  }
  if (p.quarter_quota != null && p.quarter_quota > 0) {
    items.push({
      key: "quota",
      group: "Cuota",
      label: `Cuota de este trimestre: ${p.quarter_quota}`,
      detail: "ACV nuevo a cerrar en el trimestre actual (tu cuota)",
      tool: "set_quota",
      args: { amount: p.quarter_quota },
    });
  }
  const pos = positioningFields(p.positioning ?? {});
  if (Object.keys(pos).length) {
    const args = { fields: pos };
    items.push({
      key: "positioning",
      group: "Posicionamiento",
      label: "Posicionamiento propuesto",
      detail: itemDetail("update_positioning", args) ?? "",
      tool: "update_positioning",
      args,
    });
  }
  p.segments.forEach((s, i) => {
    const ex = existingSegments.find(
      (e) => e.name.trim().toLowerCase() === s.name.trim().toLowerCase(),
    );
    const args = clean({ ...s, segment_id: ex?.id });
    items.push({
      key: `seg${i}`,
      group: "Segmentos",
      label: s.name,
      detail: itemDetail("upsert_segment", args) ?? "",
      tool: "upsert_segment",
      args,
    });
  });
  // onboarding-v3 D14: the proposed account profiles are examples of the (first) ICP, never accounts or real domains.
  const examples = icpExamples(p.target_accounts);
  p.icps.forEach((c, i) => {
    const args: Record<string, unknown> = {
      ...clean(c),
      ...(i === 0 && examples.length ? { example_accounts: examples } : {}),
    };
    items.push({
      key: `icp${i}`,
      group: "ICP",
      label: c.name,
      detail: itemDetail("create_icp", args) ?? "",
      tool: "create_icp",
      args,
    });
  });
  p.pillars.forEach((x, i) => {
    const args = clean(x);
    items.push({
      key: `pil${i}`,
      group: "Pilares de mensaje",
      label: x.title,
      detail: itemDetail("create_pillar", args) ?? "",
      tool: "create_pillar",
      args,
    });
  });
  // onboarding-v2 D9: a price (and its period) only when a source gives it; the review asks for what is missing.
  (p.products ?? []).forEach((x, i) => {
    const price = x.price != null && x.price > 0 ? x.price : null;
    const args = clean({
      name: x.name,
      description: x.description,
      price,
      billing: price ? x.billing : null,
    });
    items.push({
      key: `prod${i}`,
      group: "Productos",
      label: x.name,
      detail: itemDetail("upsert_product", args) ?? "",
      tool: "upsert_product",
      args,
      ...(price && x.source ? { source: x.source } : {}),
    });
  });
  return items;
}

/** A product proposed without price or billing period cannot be saved as it is (never the column defaults). */
export function productIncomplete(i: Pick<ProposalItem, "tool" | "args">): boolean {
  return i.tool === "upsert_product" && (i.args.price == null || i.args.billing == null);
}

/** A range with mín = máx is a point: the capacity and payback maths work on it as if it were a range. */
export function segmentRangeWarning(
  min: number | null | undefined,
  max: number | null | undefined,
): string | null {
  if (min == null || max == null) return null;
  if (min === max)
    return "El ACV mín y el máx son iguales: está bien si el segmento tiene un único precio; si no, ajusta la horquilla.";
  if (min > max) return "Atención: el ACV mín es mayor que el máx.";
  return null;
}

/**
 * The one-line summary of an item, rebuilt from its current args so an edit shows at once
 * (the card used to keep «ACV 6000–6000» after the fields were changed). null = keep the original text.
 */
export function itemDetail(tool: string, a: Record<string, unknown>): string | null {
  const v = (k: string) => (a[k] == null || a[k] === "" ? null : a[k]);
  switch (tool) {
    case "update_positioning":
      return positioningLines((a.fields ?? {}) as Record<string, unknown>)
        .map((l) => `${l.label}: ${l.value}`)
        .join("\n");
    case "upsert_segment": {
      const flat = segmentRangeWarning(
        v("acv_min") as number | null,
        v("acv_max") as number | null,
      );
      return `${v("priority") != null ? `Prioridad ${v("priority")} · ` : ""}ACV ${v("acv_min") ?? "sin dato"}–${v("acv_max") ?? "sin dato"} · ${v("motion") ?? "sin dato"}${v("win_rate_target") != null ? ` · win rate ${v("win_rate_target")}%` : ""}${v("ae_quota") != null ? ` · cuota AE ${v("ae_quota")}` : ""}${v("notes") ? `\nNota: ${v("notes")}` : ""}${flat ? `\n${flat}` : ""}`;
    }
    case "create_icp": {
      const ex = Array.isArray(a.example_accounts)
        ? (a.example_accounts as { name: string }[]).map((x) => x.name)
        : [];
      return [
        v("industries"),
        v("company_size"),
        v("why_fit") && `Encaje: ${v("why_fit")}`,
        v("anti_icp") && `Anti-ICP: ${v("anti_icp")}`,
        ex.length && `Ejemplos (no se crean como cuentas): ${ex.join(", ")}`,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "upsert_product":
      return [
        v("description"),
        v("price") == null
          ? "Precio: sin dato"
          : `Precio: ${v("price")}${v("billing") ? BILLING_SUFFIX[v("billing") as Billing] : ""}`,
      ]
        .filter(Boolean)
        .join(" · ");
    case "create_pillar":
      return [v("pain"), v("message"), v("proof") && `Prueba: ${v("proof")}`]
        .filter(Boolean)
        .join(" · ");
    default:
      return null;
  }
}
