// specs/sugerencias-contexto CA1, CA3: what each suggestion's signal is called and who can be decided together. Pure.
// The group is only a read of the queue (ADR-002): every item is still decided by its own server decider.
import type { QueueItem } from "@/lib/decision-queue";
import type { Json } from "@/integrations/supabase/types";
import { actionTool, jsonObject } from "@/lib/json";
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

// A full stop only ends the sentence before a capital («S.L. no» is not a cut), and never after an initial or a title.
const SENTENCE_END =
  /\n|(?<=[.!?])(?<!(?<!\p{L})(?:\p{Lu}|Sr|Sra|Srta|Dr|Dra|Lic|Ing|Av|núm|aprox)\.)\s+(?=[\p{Lu}¿¡«])/u;

/** The datum is the body's first sentence in its own words (D3: nothing is computed); the rest stays below. */
export function splitSignal(body: string): { datum: string | null; rest: string } {
  const text = body.trim();
  if (!text) return { datum: null, rest: "" };
  const cut = SENTENCE_END.exec(text);
  if (!cut) return { datum: text, rest: "" };
  return {
    datum: text.slice(0, cut.index).trim(),
    rest: text.slice(cut.index + cut[0].length).trim(),
  };
}

/**
 * The only actions a group may run: plain writes. A list of what is allowed, not of what spends, so a tool that
 * generates with AI, spends or is added later is decided one by one.
 */
const GROUP_ACTIONS: Readonly<Record<string, string>> = {
  create_task: "Crea una tarea",
  update_deal: "Actualiza el deal",
  update_lead: "Actualiza el lead",
  update_account: "Actualiza la cuenta",
  create_account: "Crea la cuenta",
  set_play_enabled: "Activa un play",
};

/** What approving a suggestion of a group does, in words. */
export function actionLabel(action: Json | null): string {
  const tool = actionTool(action);
  if (!tool) return "Se marca como hecha";
  const date = jsonObject(jsonObject(action)?.args)?.close_date;
  if (tool === "update_deal" && typeof date === "string" && date)
    return `Mueve el cierre al ${new Intl.DateTimeFormat("es-ES", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(date))}`;
  return GROUP_ACTIONS[tool] ?? "Hace una acción";
}

/** Out of a group: a change, a form, a question to answer, an action not in the list, what the role cannot accept. */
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
    (!tool || Object.hasOwn(GROUP_ACTIONS, tool))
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
