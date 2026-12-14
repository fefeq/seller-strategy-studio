// Onboarding v3 «Lo básico» (pure; tested): the three core questions every person answers first (D2), the declared
// maturity that only changes tone, explanations and whether documents are asked for first (D3), and how the answers
// feed the rest of the single flow (D1): the reading's notes, a proposal the blocks review can approve when there is no
// reading, and the AI prefill from the company web. Nothing here writes or calls the network.
import type { Json } from "@/integrations/supabase/types";
import { jsonObject } from "@/lib/json";
import type { SetupProposal } from "@/lib/setup-extraction";

export type Maturity = "starting" | "sensing" | "documented";
export type CoreKey = "sells" | "buyer" | "how";
export type Basics = {
  maturity: Maturity | null;
  sells: string;
  buyer: string;
  how: string;
  /** The three answers came from the AI reading the web or the pasted material, and the person has not touched them yet. */
  prefilled?: boolean;
  /** Where the prefill read from: the web's domain, or "material" for pasted text (V5: the summary names it). */
  prefilledFrom?: string;
  /** The automatic reading on entering with a web was already tried for this company (R2: once, even after a remount). */
  autoRead?: boolean;
};

export const EMPTY_BASICS: Basics = { maturity: null, sells: "", buyer: "", how: "" };
export const ANSWER_MAX = 600;

export const MATURITY_QUESTION = "¿Cuánto tienes definido de tu estrategia comercial?";
export const MATURITIES: { id: Maturity; label: string; hint: string }[] = [
  { id: "starting", label: "Empiezo", hint: "No sé bien qué es un ICP ni por dónde empezar." },
  { id: "sensing", label: "Intuyo", hint: "Sé a quién le vendo, pero no lo tengo escrito." },
  { id: "documented", label: "Documentado", hint: "Tengo deck, ICP o precios escritos." },
];

export const CORE_QUESTIONS: {
  key: CoreKey;
  prompt: string;
  example: string;
  explain: string;
}[] = [
  {
    key: "sells",
    prompt: "¿Qué vendes?",
    example: "Un software para programar publicaciones en LinkedIn, con planes desde 9 € al mes.",
    explain:
      "Tu producto o servicio en una frase, como se lo contarías a alguien que no te conoce.",
  },
  {
    key: "buyer",
    prompt: "¿A quién se lo vendes?",
    example: "Consultores y agencias de marketing de España que publican para sus clientes.",
    explain:
      "Quién te compra hoy, o quién quieres que te compre: tipo de empresa o persona, tamaño y país. Esto será tu ICP (tu cliente ideal).",
  },
  {
    key: "how",
    prompt: "¿Cómo lo vendes hoy?",
    example:
      "Se registran solos en la web con una prueba gratis; a las agencias les hacemos una demo.",
    explain:
      "El camino desde que te conocen hasta que pagan: solos en la web, con una demo, con un comercial o con socios.",
  },
];

/** What the screen shows per maturity: «Empiezo» explains every question; «Documentado» is offered its material first. */
export function maturityView(m: Maturity | null) {
  return {
    explain: m === "starting",
    example: true,
    docsFirst: m === "documented",
    sourcesHint:
      m === "starting"
        ? "Con tu web basta. Si no tienes documentos, no pasa nada: Nokko te propone y tú validas."
        : m === "documented"
          ? "Sube tu deck, tu ICP y tus precios: Nokko los lee primero y te propone a partir de ellos."
          : "Con tu web y lo que tengas a mano, Nokko te propone algo que puedes corregir.",
  };
}

const clip = (v: unknown) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX) : "";

/** Reads the stored jsonb; anything malformed becomes empty, never throws. */
export function parseBasics(raw: Json | null | undefined): Basics {
  const o = jsonObject(raw ?? null);
  if (!o) return { ...EMPTY_BASICS };
  const m = o.maturity;
  return {
    maturity: m === "starting" || m === "sensing" || m === "documented" ? m : null,
    sells: clip(o.sells),
    buyer: clip(o.buyer),
    how: clip(o.how),
    ...(o.prefilled === true ? { prefilled: true } : {}),
    ...(typeof o.prefilledFrom === "string" && o.prefilledFrom.trim()
      ? { prefilledFrom: o.prefilledFrom.trim().slice(0, 200) }
      : {}),
    ...(o.autoRead === true ? { autoRead: true } : {}),
  };
}

/** The three answers are there (the maturity is asked, but the flow never blocks on it). */
export function basicsComplete(b: Basics): boolean {
  return CORE_QUESTIONS.every((q) => b[q.key].trim().length >= 3);
}

/** What is still missing, in the order of the questions. */
export function missingAnswers(b: Basics): CoreKey[] {
  return CORE_QUESTIONS.filter((q) => b[q.key].trim().length < 3).map((q) => q.key);
}

// ---------- One question at a time (specs/ui-amigable capa 5, DESIGN P20) ----------

/** The screens of «Lo básico»: the maturity, the three core questions and «¿Está bien así?». */
export type BasicsView = "maturity" | CoreKey | "summary";
export const BASICS_VIEWS: readonly BasicsView[] = ["maturity", "sells", "buyer", "how", "summary"];

/** P1 of P20: the maturity, asked as where the person is today. */
export const MATURITY_TITLE = "¿Dónde estás hoy?";

/**
 * The screen a person lands on (E-5.5): the maturity if it is not chosen, then the first core question without an answer
 * (fewer than three letters, as `basicsComplete`), and the summary once all are there. Derived from `basics` alone: taking
 * it up again needs no new datum.
 */
export function firstUnanswered(b: Basics): BasicsView {
  if (!b.maturity) return "maturity";
  return missingAnswers(b)[0] ?? "summary";
}

export function isBasicsView(v: unknown): v is BasicsView {
  return typeof v === "string" && (BASICS_VIEWS as readonly string[]).includes(v);
}

/**
 * R6: a screen named in the URL opens only if it is not past the first unanswered one (back and «Cambiar» go to answered
 * screens; nothing skips ahead). Otherwise the page falls back to `firstUnanswered`.
 */
export function viewAllowed(v: BasicsView, b: Basics): boolean {
  return BASICS_VIEWS.indexOf(v) <= BASICS_VIEWS.indexOf(firstUnanswered(b));
}

/** A web address as the person reads it: without the protocol nor the trailing slash. */
export function webDomain(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/$/, "");
}

/** V5: the summary's lede names the real source of a prefill: the web's domain or «tu material». */
export function summaryLede(b: Basics): string {
  if (!b.prefilled) return "Revisa tus respuestas. Puedes cambiar cualquiera.";
  const from =
    b.prefilledFrom === "material"
      ? "tu material"
      : b.prefilledFrom
        ? b.prefilledFrom
        : "tu web o tu material";
  return `Las leímos de ${from}. Cambia lo que no esté bien.`;
}

/** Where Atrás goes: the screen before; the maturity is the first and has no Atrás. */
export function previousView(v: BasicsView): BasicsView | null {
  const n = BASICS_VIEWS.indexOf(v);
  return n > 0 ? BASICS_VIEWS[n - 1]! : null;
}

/** The `text-meta` line under the step bar: only the three core questions are counted. */
export function basicsMeta(v: BasicsView): string {
  if (v === "maturity") return "Lo básico · para empezar";
  if (v === "summary") return "Lo básico · tus respuestas";
  return `Lo básico · pregunta ${CORE_QUESTIONS.findIndex((q) => q.key === v) + 1} de ${CORE_QUESTIONS.length}`;
}

const ANSWERS_HEADER = "--- Tus respuestas ---";

/** A reading text without the block `basicsNotes` put in front of it (what is left is what the person pasted). */
export function withoutAnswers(text: string): string {
  if (!text.startsWith(ANSWERS_HEADER)) return text;
  const last = text.indexOf("\nCómo lo vendo hoy:");
  const end = text.indexOf("\n\n", last < 0 ? 0 : last);
  return end < 0 ? "" : text.slice(end + 2);
}

/** The answers as notes for the reading: the AI reads them with the web and documents (they feed lines and ICP). */
export function basicsNotes(b: Basics): string {
  if (!basicsComplete(b)) return "";
  return [
    ANSWERS_HEADER,
    `Qué vendo: ${b.sells.trim()}`,
    `A quién se lo vendo: ${b.buyer.trim()}`,
    `Cómo lo vendo hoy: ${b.how.trim()}`,
  ].join("\n");
}

const firstClause = (s: string, max = 80) => {
  const t = s.trim().replace(/\s+/g, " ");
  const cut = t.split(/[.;:\n]/)[0]!.trim();
  return (cut.length > max ? `${cut.slice(0, max - 1).trimEnd()}…` : cut) || t.slice(0, max);
};

/**
 * Without a reading (no key, no sources or a skipped reading) the answers still become a proposal for the block review:
 * an ICP from «a quién», the positioning sentence pieces the person wrote and nothing invented (no segments, no figures).
 * Everything is marked as confirmed by «Tus respuestas», so the review shows where it comes from.
 */
export function proposalFromBasics(b: Basics): SetupProposal | null {
  if (!basicsComplete(b)) return null;
  const empty = {
    best_customers: null,
    alternatives: null,
    differentiation: null,
    value: null,
    trend: null,
    product_name: null,
    target_customer: null,
    need: null,
    category: null,
    key_benefit: null,
    competitive_alternative: null,
    differentiator: null,
    one_liner: null,
    short_pitch: null,
    elevator_pitch: null,
    tagline: null,
  };
  return {
    summary: "Propuesta a partir de tus respuestas: sin lectura de fuentes, nada inventado.",
    currency: null,
    quarter_quota: null,
    positioning: { ...empty, best_customers: b.buyer.trim(), one_liner: b.sells.trim() },
    segments: [],
    icps: [
      {
        name: firstClause(b.buyer),
        industries: null,
        company_size: null,
        geography: null,
        why_fit: `Lo dijiste tú: ${b.buyer.trim()}. Cómo lo compran hoy: ${b.how.trim()}`.slice(
          0,
          600,
        ),
        anti_icp: null,
      },
    ],
    pillars: [],
    target_accounts: [],
    business_lines: [],
    questions: [],
    basis: [
      { block: "icp", level: "confirmed", source: "Tus respuestas" },
      { block: "positioning", level: "confirmed", source: "Tus respuestas" },
    ],
  };
}

/** Suggested name for the first business line when nothing better is proposed: what the person sells. */
export function lineNameFromBasics(b: Basics): string {
  return b.sells.trim() ? firstClause(b.sells, 60) : "";
}

// ---------- AI prefill (the server function asks; these are the schema and the reader) ----------

export const PREFILL_SYSTEM =
  "Eres un estratega GTM. A partir de la web o del material de una empresa, respondes tres preguntas en lenguaje llano, en español neutro y de tú, como si fueras la propia empresa: sells = qué vende (producto o servicio y, si aparece, precio); buyer = a quién se lo vende (tipo de empresa o persona, tamaño y país si aparecen); how = cómo lo vende hoy (registro solo en la web, demo, comercial, socios). Una o dos frases cada una, sin exclamaciones ni emoji. Usa solo lo que dicen las fuentes: si algo no aparece, deja ese campo vacío en lugar de inventarlo.";

export const PREFILL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sells", "buyer", "how"],
  properties: {
    sells: { type: "string" },
    buyer: { type: "string" },
    how: { type: "string" },
  },
};

/** The AI answer as prefilled answers; invalid JSON throws a Spanish message, empty fields stay empty. */
export function parsePrefill(raw: string): Pick<Basics, CoreKey> {
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    throw new Error("La IA no devolvió respuestas válidas. Escríbelas tú o inténtalo de nuevo.");
  }
  const r = (o ?? {}) as Record<string, unknown>;
  return { sells: clip(r.sells), buyer: clip(r.buyer), how: clip(r.how) };
}

/** Prefilled answers never overwrite what the person already wrote; `from` is the domain read or "material". */
export function mergePrefill(b: Basics, p: Pick<Basics, CoreKey>, from?: string): Basics {
  const out: Basics = { ...b };
  let any = false;
  for (const q of CORE_QUESTIONS)
    if (!b[q.key].trim() && p[q.key]) {
      out[q.key] = p[q.key];
      any = true;
    }
  return any ? { ...out, prefilled: true, ...(from ? { prefilledFrom: from } : {}) } : out;
}
