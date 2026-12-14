// Onboarding rules (pure; tested): the seven strategy blocks and their order per archetype, where each proposed
// item belongs, its level and source, what the person already wrote (never overwritten), the live ticker
// findings and the cost estimate shown before reading.
import { CAPABILITIES } from "@/lib/orchestrator/planner";
import type { Archetype } from "@/lib/gtm-diagnosis";
import type { ProposalItem, SetupProposal } from "@/lib/setup-extraction";
import type { Json } from "@/integrations/supabase/types";
import { jsonObject } from "@/lib/json";
import { setupStatus, type SetupData } from "@/lib/setup-schema";
import { formatMoney } from "@/lib/money";

export type Depth = "express" | "standard" | "deep";
export type BlockId =
  "company" | "icp" | "segments" | "positioning" | "messages" | "goals" | "products";
export type Level = "confirmed" | "inferred" | "assumed";
export type BlockState = {
  status: "approved" | "skipped";
  at: string;
  undo?: { table: string; id: string }[];
  /** Points saved when it was approved (onboarding-v2); older sessions have none. */
  count?: number;
};
/**
 * A line of the reading with its source. With `block` it is shown inside that block of the review; without it it is
 * only the log of the job. The confirm/edit/discard fields come from sessions saved before onboarding-v2.
 */
export type Finding = {
  at: string;
  text: string;
  source: string | null;
  confirmedBy?: string;
  confirmedAt?: string;
  edited?: boolean;
  discardedAt?: string;
  sourceRemoved?: boolean;
  block?: BlockId;
};
export type Opinion = { block: BlockId; persona: string; text: string };

export const BLOCKS: { id: BlockId; label: string; groups: string[] }[] = [
  { id: "company", label: "Empresa y moneda", groups: ["Empresa"] },
  { id: "icp", label: "ICP y cuentas objetivo", groups: ["ICP", "Cuentas objetivo"] },
  { id: "segments", label: "Segmentos y benchmarks", groups: ["Segmentos"] },
  { id: "positioning", label: "Posicionamiento", groups: ["Posicionamiento"] },
  { id: "messages", label: "Mensajes", groups: ["Pilares de mensaje"] },
  { id: "goals", label: "Objetivos y cuota", groups: ["Cuota"] },
  { id: "products", label: "Productos", groups: ["Productos"] },
];
export const BLOCK_LABEL = Object.fromEntries(BLOCKS.map((b) => [b.id, b.label])) as Record<
  BlockId,
  string
>;
export const LEVEL_LABEL: Record<Level, string> = {
  confirmed: "Confirmado",
  inferred: "Deducido",
  assumed: "Supuesto",
};
/** «Rehacer con IA» accepts a pasted document (positioning, notes, a transcript), not just a one-liner. */
export const REDO_HINT_MAX = 15000;

/**
 * The archetype decides what is approved first: PLG and consumer start from the message, enterprise from the accounts.
 * «Empresa y moneda» always opens the review and Productos closes it.
 */
export function blockOrder(archetype: Archetype | null | undefined): BlockId[] {
  return [...strategyOrder(archetype), "products"];
}

function strategyOrder(archetype: Archetype | null | undefined): BlockId[] {
  if (archetype === "A" || archetype === "D" || archetype === "E")
    return ["company", "positioning", "messages", "icp", "segments", "goals"];
  if (archetype === "C") return ["company", "icp", "segments", "goals", "positioning", "messages"];
  return ["company", "icp", "segments", "positioning", "messages", "goals"];
}

export function blockOf(item: Pick<ProposalItem, "group">): BlockId {
  return BLOCKS.find((b) => b.groups.includes(item.group))?.id ?? "company";
}

/** Level and source of a block as the AI stated them; without a statement the block counts as Nokko's assumption. */
export function blockBasis(
  p: SetupProposal | null,
  block: BlockId,
): { level: Level; source: string } {
  const b = p?.basis?.find((x) => x.block === block);
  if (!b) return { level: "assumed", source: "Supuesto de Nokko" };
  return {
    level: b.level,
    source: b.source?.trim() || (b.level === "assumed" ? "Supuesto de Nokko" : "Tus fuentes"),
  };
}

const filled = (v: unknown) => (typeof v === "string" ? v.trim().length > 0 : v != null);
const SEGMENT_FIELDS = ["acv_min", "acv_max", "win_rate_target", "ae_quota"] as const;

/**
 * Drops from the proposal whatever the company already has written: positioning fields with a value, segment
 * figures already set (matched by name), this quarter's quota and the same currency. Returns what was kept.
 */
export function protectManual(
  items: ProposalItem[],
  existing: Pick<SetupData, "positioning" | "segments" | "quotas" | "quarter" | "currency">,
) {
  const kept: string[] = [];
  const out: ProposalItem[] = [];
  for (const it of items) {
    if (it.tool === "update_positioning") {
      const fields = { ...((it.args.fields as Record<string, unknown>) ?? {}) };
      for (const k of Object.keys(fields))
        if (filled(existing.positioning?.[k])) {
          delete fields[k];
          kept.push(`Posicionamiento: ${k}`);
        }
      if (Object.values(fields).some(filled)) out.push({ ...it, args: { ...it.args, fields } });
      continue;
    }
    if (it.tool === "upsert_segment") {
      const name = String(it.args.name ?? "")
        .trim()
        .toLowerCase();
      const seg = existing.segments.find((s) => s.name.trim().toLowerCase() === name);
      if (!seg) {
        out.push(it);
        continue;
      }
      const args = { ...it.args };
      for (const k of SEGMENT_FIELDS)
        if (seg[k] != null && k in args) {
          delete args[k];
          kept.push(`${seg.name}: ${k}`);
        }
      if (Object.keys(args).some((k) => k !== "name" && k !== "segment_id" && filled(args[k])))
        out.push({ ...it, args });
      continue;
    }
    if (
      it.tool === "set_quota" &&
      existing.quotas.some((q) => q.period === existing.quarter && Number(q.amount) > 0)
    ) {
      kept.push("Cuota del trimestre");
      continue;
    }
    if (it.tool === "set_currency" && existing.currency && existing.currency === it.args.currency)
      continue;
    out.push(it);
  }
  return { items: out, kept };
}

/** Puts back into a proposal only the redone block, so a redo never touches what was already reviewed. */
export function mergeBlock(
  prev: SetupProposal,
  next: SetupProposal,
  block: BlockId,
): SetupProposal {
  const basis = [
    ...(prev.basis ?? []).filter((b) => b.block !== block),
    ...(next.basis ?? []).filter((b) => b.block === block),
  ];
  const pick: Record<BlockId, Partial<SetupProposal>> = {
    company: { currency: next.currency },
    icp: { icps: next.icps, target_accounts: next.target_accounts },
    segments: { segments: next.segments },
    positioning: { positioning: next.positioning },
    messages: { pillars: next.pillars },
    goals: { quarter_quota: next.quarter_quota ?? null },
    products: { products: next.products ?? [] },
  };
  return { ...prev, ...pick[block], basis };
}

/**
 * What the reading understood, one or two lines per point with its source, each in the block it will be reviewed in
 * (CA2). A finding without a source carries null: the screen says «Sin fuente atribuida». No amount without currency.
 */
export function proposalFindings(
  p: SetupProposal,
  currency: string,
): { block?: BlockId; text: string; source: string | null }[] {
  const src = (b: BlockId) => p.basis?.find((x) => x.block === b)?.source?.trim() || null;
  const out: { block?: BlockId; text: string; source: string | null }[] = [];
  const add = (block: BlockId, text: string, source = src(block)) =>
    out.push({ block, text, source });
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  const point = (name: string, detail: string) => (detail ? `${name}: ${detail}` : name);

  if (p.currency && p.currency !== currency) add("company", `Moneda de tus fuentes: ${p.currency}`);
  const pos = p.positioning ?? {};
  if (pos.category)
    add("positioning", `Categoría: ${pos.category}${pos.one_liner ? `. ${pos.one_liner}` : ""}`);
  const alt = pos.competitive_alternative || pos.alternatives;
  if (alt) add("positioning", `Competidores y alternativas: ${alt}`);
  for (const s of p.segments) add("segments", point(s.name, join(s.notes)));
  for (const c of p.icps)
    add("icp", point(c.name, join(c.industries, c.company_size, c.geography, c.why_fit)));
  if (p.target_accounts.length)
    add("icp", `Ejemplos de cuenta del ICP: ${p.target_accounts.map((a) => a.name).join(", ")}`);
  for (const x of p.pillars) add("messages", point(x.title, join(x.pain, x.message)));
  if (p.quarter_quota)
    add("goals", `Objetivo del trimestre: ${formatMoney(p.quarter_quota, p.currency || currency)}`);
  for (const x of p.products ?? [])
    add("products", point(x.name, join(x.description)), x.source?.trim() || src("products"));
  if (p.business_lines?.length)
    out.push({
      text: `Líneas de negocio propuestas: ${p.business_lines.map((l) => l.name).join(", ")}`,
      source: p.business_lines.find((l) => l.source)?.source ?? null,
    });
  if (p.questions.length)
    out.push({
      text: `Me faltan ${p.questions.length} ${p.questions.length === 1 ? "dato" : "datos"}: te lo pregunto en Sugerencias`,
      source: null,
    });
  return out;
}

/** Approximate spend on paid sources before reading (AI calls run on the company's own keys and are not counted). */
export function readingCost(depth: Depth, hasUrl: boolean): number {
  const cost = (need: keyof typeof CAPABILITIES, service: string) =>
    CAPABILITIES[need].options.find((o) => o.service === service)?.cost ?? 0;
  let c = hasUrl ? cost("research_account", "firecrawl") : 0;
  if (depth === "deep")
    c +=
      cost("competitors", "firecrawl") +
      cost("competitors", "perplexity") +
      cost("research_account", "parallel");
  return Math.round(c * 100) / 100;
}

/** The roadmap stays in Inicio until the strategy is complete or the person hides it. */
export function showRoadmapCard(
  session: { completed_at: string | null } | null | undefined,
  setupPct: number,
): boolean {
  return !!session && !session.completed_at && setupPct < 100;
}

/** Every block decided (approved or skipped). */
export function blocksDecided(
  order: BlockId[],
  status: Partial<Record<BlockId, BlockState>>,
  present: Set<BlockId>,
): boolean {
  return order.filter((b) => present.has(b)).every((b) => !!status[b]);
}

/**
 * The steps of the one onboarding flow (D1), in order; the labels live in the route. «basics» (the three core questions
 * and the maturity, D2–D3) always comes first; the old fast path is the «express» depth.
 */
export const STEP_IDS = [
  "basics",
  "depth",
  "sources",
  "reading",
  "diagnosis",
  "blocks",
  "roadmap",
] as const;
export type Step = (typeof STEP_IDS)[number];

export type OnboardingProgress = { step: number; of: number; left: number };

/**
 * specs/ui-amigable D8 + D12 · R4: the sidebar card «Paso N de 7 · Seguir» and «te faltan N», counted over the 7 steps.
 * Same rule as the Inicio card (`showRoadmapCard`): no onboarding session, hidden, or strategy at 100 % → no card; also
 * none while either answer is unknown, so it never flashes. The last step only ends at 100 %, so while the card shows
 * it says at most «Paso 6 de 7 · te faltan 2», never «Paso 7 de 7».
 */
export function onboardingProgress(
  session: { step: string | null; completed_at: string | null } | null | undefined,
  setupPct: number | undefined,
): OnboardingProgress | null {
  if (setupPct === undefined || !showRoadmapCard(session, setupPct)) return null;
  const of = STEP_IDS.length;
  const at = Math.max(0, (STEP_IDS as readonly string[]).indexOf(session?.step ?? ""));
  const step = Math.min(at + 1, of - 1);
  return { step, of, left: of - step + 1 };
}

/** The one definition of «onboarding finished» per person: they reached the roadmap. `completed_at` only means «card hidden». */
export function onboardingDone(s: { step: string | null } | null | undefined): boolean {
  return s?.step === "roadmap";
}

/**
 * Which steps the person can open. The diagnosis never needs a proposal (no sources, or a failed reading). Depth and
 * sources wait for the three core answers (CA1), except for «Documentado», who is offered to bring the material first
 * (CA3), and for sessions that already went further before v3 (`hasBasics` absent means a pre-v3 caller).
 */
export function stepReachable(
  step: Step,
  i: {
    readJobId: string | null;
    hasProposal: boolean;
    hasDiagnosis: boolean;
    hasBasics?: boolean;
    docsFirst?: boolean;
  },
): boolean {
  if (step === "depth" || step === "sources")
    return (
      i.hasBasics !== false || !!i.docsFirst || !!i.readJobId || i.hasProposal || i.hasDiagnosis
    );
  if (step === "reading") return !!i.readJobId;
  if (step === "blocks") return i.hasProposal;
  if (step === "roadmap") return i.hasDiagnosis;
  return true;
}

/**
 * F-007 (specs/uat-fede-1): the step a saved session opens. A saved step that cannot be opened (say «Revisión» without a
 * proposal) falls back to the last step before it that can, never to the start of the walkthrough.
 */
export function openStep(saved: Step, can: (s: Step) => boolean): Step {
  for (let n = STEP_IDS.indexOf(saved); n >= 0; n--) if (can(STEP_IDS[n]!)) return STEP_IDS[n]!;
  return "basics";
}

/** F-007: going back to «Tus fuentes» once a reading left a proposal asks first, because reading again replaces it. */
export function backToSourcesNeedsConfirm(
  target: Step,
  current: Step,
  i: { readJobId: string | null; hasProposal: boolean },
): boolean {
  return (
    target === "sources" &&
    current !== "sources" &&
    !!i.readJobId &&
    i.hasProposal &&
    STEP_IDS.indexOf(current) > STEP_IDS.indexOf("sources")
  );
}

/** After saving the diagnosis: approve the proposal if there is one, otherwise the walkthrough is done. */
export function nextStepAfterDiagnosis(hasProposal: boolean): "blocks" | "roadmap" {
  return hasProposal ? "blocks" : "roadmap";
}

export type CompanyDiagnosisSummary = {
  archetype: string;
  name: string | null;
  motion: string | null;
  stage: string | null;
  nextStep: string | null;
};

/** What the GTM diagnosis says, without the ticket or the framework lists; a malformed jsonb gives null, never throws. */
function diagnosisSummary(raw: unknown): CompanyDiagnosisSummary | null {
  const obj = jsonObject(raw as Json | null | undefined);
  const result = jsonObject((obj?.result ?? null) as Json | null);
  if (!result || typeof result.archetype !== "string" || !result.archetype) return null;
  const input = jsonObject((obj?.input ?? null) as Json | null);
  const text = (v: Json | undefined) => (typeof v === "string" && v ? v : null);
  return {
    archetype: result.archetype,
    name: text(result.name),
    motion: text(result.motion),
    stage: text(input?.stage),
    nextStep: text(result.nextStep),
  };
}

/** The word for a company without a GTM diagnosis: the piece that /onboarding fixes (the rest of the blocking ones are fixed in /setup). */
export const GTM_DIAGNOSIS_MISSING = "Diagnóstico GTM sin hacer";

/** The word for segments without an ACV range: listed in `missing` but it does not block `ready`. */
export const SEGMENTS_MISSING = "Segmentos sin rango de ACV";

/** `missing` without the pieces that do not block `ready` (today only the segments): what is really missing to propose plays. */
export function blockingMissing(status: { missing: string[] }): string[] {
  return status.missing.filter((m) => m !== SEGMENTS_MISSING);
}

/**
 * What NOKKO knows about the company's onboarding and what is missing for the plays diagnosis. `ready` needs the GTM
 * diagnosis plus complete positioning and ICP (the rule lives in setup-schema.ts); segments are listed but do not block.
 */
export function companyOnboardingStatus({
  mine,
  companyDiagnosis,
  setup,
}: {
  mine: { step: string | null; diagnosis: unknown } | null;
  companyDiagnosis: unknown;
  setup: SetupData;
}) {
  const done = new Map(setupStatus(setup).items.map((i) => [i.id, i.done]));
  const strategy = {
    positioning: !!done.get("positioning"),
    icp: !!done.get("icp"),
    segments: !!done.get("segments"),
  };
  const diagnosis = diagnosisSummary(companyDiagnosis);
  const missing = [
    diagnosis ? null : GTM_DIAGNOSIS_MISSING,
    strategy.positioning ? null : "Posicionamiento sin completar",
    strategy.icp ? null : "ICP sin completar",
    strategy.segments ? null : SEGMENTS_MISSING,
  ].filter((x): x is string => !!x);
  return {
    mine: { step: mine?.step ?? null, done: onboardingDone(mine) },
    diagnosis,
    strategy,
    missing,
    ready: diagnosis !== null && strategy.positioning && strategy.icp,
  };
}
