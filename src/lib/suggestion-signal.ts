// specs/sugerencias-contexto CA1, CA3: what each suggestion's signal is called and who can be decided together. Pure.
// The group is only a read of the queue (ADR-002): every item is still decided by its own server decider.
import { SPEND_TOOLS } from "@/lib/agent/spend-confirm";
import type { QueueItem } from "@/lib/decision-queue";
import { actionTool } from "@/lib/json";
import { SETUP_QUESTION } from "@/lib/setup-questions";
import {
  canAcceptStrategy,
  isProposalWithChange,
  needsExecuteForm,
  parseStrategy,
} from "@/lib/strategy-suggestions";

/** Approved by Marcelo (D6). A detector that is not here reads «Sugerencia» and never forms a group. */
export const SIGNAL_LABELS: Readonly<Record<string, string>> = {
  stale_deal: "Deal sin movimiento",
  deal_stale: "Deal sin movimiento",
  past_close_date: "Cierre vencido",
  meddpicc_gaps: "Huecos de MEDDPICC",
  no_decision_maker: "Sin decisor",
  meeting_no_prep: "Reunión sin preparar",
  meeting_no_notes: "Reunión sin notas",
  late_lead: "Lead sin respuesta",
  followup_sequence: "Seguimiento pendiente",
  low_coverage: "Cobertura de pipeline baja",
  account_missing_key: "Cuenta sin datos clave",
  account_signal: "Novedad en la cuenta",
  account_cooling: "Cuenta que se enfría",
  account_researched: "Cuenta investigada",
  lead_enriched: "Lead enriquecido",
  meeting_prepped: "Reunión preparada",
  unassigned_accounts: "Cuentas sin dueño",
  product_qualified: "Uso de producto alto",
  usage_drop: "Caída de uso",
  trial_conversion: "Conversión de prueba baja",
  registration_expiring: "Registro por vencer",
  setup_incomplete: "Configuración incompleta",
  onboarding_stalled: "Puesta en marcha detenida",
  discoveries: "Nuevos descubiertos",
  plays_diagnosis: "Diagnóstico de plays",
  setup_question: "Pregunta para configurar",
};

const knownSignal = (detector: string) => Object.hasOwn(SIGNAL_LABELS, detector);
export const signalLabel = (detector: string) =>
  knownSignal(detector) ? SIGNAL_LABELS[detector]! : "Sugerencia";

/** An operational suggestion is named by its signal; anything else keeps the origin the queue gave it. */
export const originLabel = (item: QueueItem) =>
  item.kind === "suggestion" && !parseStrategy(item.row.strategy)
    ? signalLabel(item.row.detector)
    : item.origin;

/** The datum is the body's first sentence in its own words (D3: nothing is computed); the rest stays below. */
export function splitSignal(body: string): { datum: string | null; rest: string } {
  const text = body.trim();
  if (!text) return { datum: null, rest: "" };
  // A full stop only ends the sentence before a capital, so «S.L. no» is not a cut.
  const cut = /\n|(?<=[.!?])\s+(?=[\p{Lu}¿¡«])/u.exec(text);
  if (!cut) return { datum: text, rest: "" };
  return {
    datum: text.slice(0, cut.index).trim(),
    rest: text.slice(cut.index + cut[0].length).trim(),
  };
}

/** Out of a group: a change, a form, a question to answer, what spends, and what this role cannot accept. */
function groupable(item: QueueItem, roles: readonly string[]): boolean {
  if (item.kind !== "suggestion") return false;
  const { detector, strategy, action } = item.row;
  const tool = actionTool(action);
  return (
    knownSignal(detector) &&
    detector !== SETUP_QUESTION &&
    !isProposalWithChange(strategy) &&
    !needsExecuteForm(strategy) &&
    canAcceptStrategy(roles, strategy) &&
    !(tool && tool in SPEND_TOOLS)
  );
}

export type SignalGroup = {
  detector: string;
  /** The open one first. */
  members: QueueItem[];
  /** Same signal, decided one by one. */
  excluded: number;
};

/** The group of the open item over what the queue shows; null with fewer than two to decide together. */
export function signalGroup(
  current: QueueItem,
  items: readonly QueueItem[],
  roles: readonly string[],
): SignalGroup | null {
  if (current.kind !== "suggestion" || !groupable(current, roles)) return null;
  const { detector } = current.row;
  const same = items.filter((i) => i.kind === "suggestion" && i.row.detector === detector);
  const others = same.filter((i) => i.key !== current.key && groupable(i, roles));
  if (!others.length) return null;
  return {
    detector,
    members: [current, ...others],
    excluded: same.length - others.length - 1,
  };
}
