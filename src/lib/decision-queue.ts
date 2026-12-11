// Cola única (specs/cola-unica, ADR-002): the one model of «what waits for a yes or a no». Pure and tested.
// The queue does not exist in the database: it is built from suggestions, agent_pending_actions, approvals and
// strategy_changes (rows loaded by decision-queue-data.ts) and every item is decided by its usual server decider.
import type { Json } from "@/integrations/supabase/types";
import { SPEND_TOOLS, providerLabel } from "@/lib/agent/spend-confirm";
import { canDecideApprovals } from "@/lib/roles";
import { canApplyChange, type ChangeTable } from "@/lib/strategy-execute";
import { canViewStrategy, limitStrategy, ELEMENT_LABEL } from "@/lib/strategy-suggestions";

export type QueueSource = "suggestions" | "actions" | "approvals" | "strategy";

/** How each source is named when it could not be read (S10). */
export const SOURCE_NOUN: Record<QueueSource, string> = {
  suggestions: "las sugerencias",
  actions: "las acciones del agente",
  approvals: "las aprobaciones",
  strategy: "los cambios de estrategia",
};

export type SuggestionRow = {
  id: string;
  title: string;
  body: string;
  priority: number;
  link: string | null;
  action: Json;
  created_at: string;
  detector: string;
  dedupe_key: string;
  strategy: unknown;
  user_id: string | null;
};
export type ActionRow = {
  id: string;
  tool: string;
  args: unknown;
  source: string;
  summary: string;
  conversation_id: string | null;
  created_at: string;
};
export type ApprovalItemRow = {
  id: string;
  kind: string;
  title: string;
  evidence: string | null;
  created_by: string | null;
  created_at: string;
};
export type ChangeRow = {
  id: string;
  suggestion_id: string;
  element: string;
  op: string;
  target_table: string | null;
  values: unknown;
  base: unknown;
  created_by?: string | null;
  created_at: string;
};

/** The deal a stage change moves and where to, in words; null in either means it could not be read (D23). */
export type StageMove = { dealId: string; deal: string | null; stage: string | null };

/** What applying a stage_change would move, read exactly as decide_approval reads it. */
export function stageMoveOf(a: Pick<ApprovalItemRow, "kind" | "evidence">) {
  if (a.kind !== "stage_change") return null;
  try {
    const p = JSON.parse(a.evidence ?? "{}") as { deal_id?: unknown; stage?: unknown };
    return p && typeof p.deal_id === "string" && p.deal_id && typeof p.stage === "string" && p.stage
      ? { dealId: p.deal_id, stage: p.stage }
      : null;
  } catch {
    return null;
  }
}

/** One estimate per currency; currencies are never converted or added together. */
export type Cost = { currency: string; value: number };

export type QueueRows = {
  suggestions: SuggestionRow[];
  actions: ActionRow[];
  approvals: ApprovalItemRow[];
  changes: ChangeRow[];
  accountNames: Record<string, string>;
  /** meeting id → account id, so a meeting step joins its account's item (D13). */
  meetingAccounts: Record<string, string>;
  people: Record<string, string>;
  /** approval id → what its stage change would move. */
  moves: Record<string, StageMove>;
  /** suggestion id → who accepted it. */
  acceptedBy: Record<string, string[]>;
  /** suggestion id → the suggestion a change came from. */
  origins: Record<string, { title: string; status: string; strategy: unknown }>;
  /** tool → what the company's own measured history says it costs. */
  costs: Record<string, Cost[]>;
};

export const emptyRows = (): QueueRows => ({
  suggestions: [],
  actions: [],
  approvals: [],
  changes: [],
  accountNames: {},
  meetingAccounts: {},
  people: {},
  origins: {},
  moves: {},
  acceptedBy: {},
  costs: {},
});

export type Priority = 1 | 2 | 3;
export const PRIORITY_LABEL: Record<Priority, string> = {
  1: "Urgente",
  2: "Importante",
  3: "Cuando puedas",
};

export type PilotStep = {
  id: string;
  tool: string;
  label: string;
  provider: string;
  costs: Cost[];
  /** The cost in words, «sin dato» when the company has no measured history of that tool. */
  cost: string;
};

type Base = {
  key: string;
  id: string;
  priority: Priority;
  title: string;
  /** Where it comes from, in words (CA2). */
  origin: string;
  createdAt: string;
  /** What the «Gasta» column says. */
  spend: { text: string; spends: boolean };
};

export type QueueItem = Base &
  (
    | { kind: "suggestion"; row: SuggestionRow }
    | { kind: "action"; action: ActionRow }
    | { kind: "pilot"; accountName: string | null; steps: PilotStep[] }
    | { kind: "approval"; approval: ApprovalItemRow; move: StageMove | null }
    /** proposedBy: set unless whoever saved the proposal is who accepted the suggestion (D22, D25). */
    | { kind: "change"; change: ChangeRow; proposedBy: string | null; fromServer: boolean }
  );

export type QueueKind = QueueItem["kind"];

const NO_SPEND = { text: "No gasta", spends: false };
export const REVIEW_ORIGIN = "Del agente · por la revisión con IA";
const NO_DATA = "sin dato";

/** The pilot's pointer suggestion: its steps are the queue item, so it never counts on its own (CA1, S5). */
export const PILOT_POINTER = "account_researched";

const amount = (c: Cost) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: c.currency,
    currencyDisplay: "code",
    maximumFractionDigits: 4,
  }).format(c.value);

const costText = (costs: Cost[]) =>
  costs.length
    ? [...costs]
        .sort((a, b) => a.currency.localeCompare(b.currency))
        .map(amount)
        .join(" · ")
    : NO_DATA;

function sumCosts(costs: Cost[]): Cost[] {
  const by = new Map<string, number>();
  for (const c of costs) by.set(c.currency, (by.get(c.currency) ?? 0) + c.value);
  return [...by].map(([currency, value]) => ({ currency, value }));
}

/** «Total» only when every step has a cost; otherwise «Al menos» the known ones and how many are missing. */
export function pilotTotal(steps: PilotStep[]) {
  const unknown = steps.filter((s) => !s.costs.length).length;
  const sum = sumCosts(steps.flatMap((s) => s.costs));
  return {
    label: unknown && sum.length ? "Al menos" : "Total",
    amount: costText(sum),
    unknown,
  };
}

/** What a person reads of an agent action: without the machine suffix about spend nor the pilot prefix (CA10). */
export const plainSummary = (summary: string) =>
  summary
    .replace(/\s·\sgasta\s[\s\S]*$/i, "")
    .replace(/^Piloto automático · /, "")
    .trim();

export const actionOrigin = (source: string) =>
  source === "autopilot" ? "Piloto automático" : source === "mcp" ? "Asistente de IA" : "Agente";

const shortName = (full: string) => {
  const [first = "", ...rest] = full.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first;
};

const argText = (args: unknown, key: string): string | null => {
  const v = args && typeof args === "object" ? (args as Record<string, unknown>)[key] : null;
  return typeof v === "string" && v ? v : null;
};

const prio = (n: number): Priority => (n === 1 ? 1 : n === 3 ? 3 : 2);

function suggestionItems(
  rows: SuggestionRow[],
  who: { userId: string; roles: string[] },
  now: Date,
): QueueItem[] {
  const own = rows.filter(
    (r) =>
      r.detector !== PILOT_POINTER &&
      (!r.user_id || r.user_id === who.userId) &&
      canViewStrategy(r, who.roles),
  );
  // At most 7 strategic suggestions open at once (CA-7); the operational ones are not capped.
  return limitStrategy(own, now).map((row) => ({
    kind: "suggestion" as const,
    key: `s:${row.id}`,
    id: row.id,
    priority: prio(row.priority),
    title: row.title,
    // specs/bucle-visible: what the review proposed says so (P13).
    origin: row.dedupe_key.includes(":review:") ? REVIEW_ORIGIN : "Sugerencia",
    createdAt: row.created_at,
    spend: NO_SPEND,
    row,
  }));
}

function actionItem(a: ActionRow, costs: QueueRows["costs"]): QueueItem {
  const spends = a.tool in SPEND_TOOLS;
  return {
    kind: "action",
    key: `g:${a.id}`,
    id: a.id,
    priority: 2,
    title: plainSummary(a.summary),
    origin: actionOrigin(a.source),
    createdAt: a.created_at,
    spend: spends ? { text: costText(costs[a.tool] ?? []), spends } : NO_SPEND,
    action: a,
  };
}

/** One item per account with every pilot step inside (D13); a step with no account stands alone. */
function pilotItems(actions: ActionRow[], rows: QueueRows): QueueItem[] {
  const groups = new Map<string, { account: string | null; actions: ActionRow[] }>();
  for (const a of actions) {
    const meeting = argText(a.args, "meeting_id");
    const account =
      argText(a.args, "account_id") ?? (meeting ? (rows.meetingAccounts[meeting] ?? null) : null);
    const key = account ?? a.id;
    const g = groups.get(key) ?? { account, actions: [] };
    g.actions.push(a);
    groups.set(key, g);
  }
  return [...groups].map(([key, g]) => {
    const ordered = [...g.actions].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    );
    const steps: PilotStep[] = ordered.map((a) => {
      const costs = rows.costs[a.tool] ?? [];
      return {
        id: a.id,
        tool: a.tool,
        label: plainSummary(a.summary),
        provider: providerLabel(a.tool) ?? "Nokko",
        costs,
        cost: costText(costs),
      };
    });
    const accountName = (g.account && rows.accountNames[g.account]) || null;
    const total = pilotTotal(steps);
    return {
      kind: "pilot" as const,
      key: `p:${key}`,
      id: key,
      priority: 2 as const,
      title:
        steps.length === 1
          ? steps[0]!.label
          : `${accountName ?? "Una cuenta"}: ${steps.length} pasos del piloto`,
      origin: actionOrigin("autopilot"),
      createdAt: ordered[0]!.created_at,
      spend: {
        text: total.unknown && total.amount !== NO_DATA ? `${total.amount} +` : total.amount,
        spends: true,
      },
      accountName,
      steps,
    };
  });
}

/**
 * The queue of one person: only what they can decide (D7, D19), most urgent first and newest first inside a
 * priority. The same rules for the screen, Inicio, the briefing, the daily email and the agent (D8).
 */
export function decisionQueue(
  rows: QueueRows,
  who: { userId: string; roles: string[] },
  now: Date = new Date(),
): QueueItem[] {
  const pilot = rows.actions.filter((a) => a.source === "autopilot");
  const approvals: QueueItem[] = canDecideApprovals(who.roles)
    ? rows.approvals.map((a) => {
        const by = a.created_by ? rows.people[a.created_by] : null;
        return {
          kind: "approval" as const,
          key: `a:${a.id}`,
          id: a.id,
          priority: 2 as const,
          title: a.title,
          origin: by ? `Aprobación · ${shortName(by)}` : "Aprobación",
          createdAt: a.created_at,
          spend: NO_SPEND,
          approval: a,
          move: stageMoveOf(a)
            ? (rows.moves[a.id] ?? { dealId: stageMoveOf(a)!.dealId, deal: null, stage: null })
            : null,
        };
      })
    : [];
  const changes: QueueItem[] = rows.changes
    .filter(
      (c) =>
        canApplyChange(who.roles, c.target_table as ChangeTable | null) &&
        // D25: only what comes from an accepted suggestion is a decision waiting.
        rows.origins[c.suggestion_id]?.status === "approved",
    )
    .map((c) => ({
      kind: "change" as const,
      key: `c:${c.id}`,
      id: c.id,
      priority: 3 as const,
      title:
        rows.origins[c.suggestion_id]?.title ??
        `${ELEMENT_LABEL[c.element as keyof typeof ELEMENT_LABEL] ?? "Estrategia"}: cambio propuesto`,
      origin: "Cambio de estrategia",
      createdAt: c.created_at,
      spend: NO_SPEND,
      change: c,
      // D25: a proposal with no author is not the accepter's either.
      proposedBy:
        c.created_by && rows.acceptedBy[c.suggestion_id]?.includes(c.created_by)
          ? null
          : c.created_by && rows.people[c.created_by]
            ? shortName(rows.people[c.created_by]!)
            : "otra persona",
      /** The server wrote its suggestion («strategy» is only the server's), so its title can travel. */
      fromServer: rows.origins[c.suggestion_id]?.strategy != null,
    }));
  return [
    ...suggestionItems(rows.suggestions, who, now),
    ...rows.actions.filter((a) => a.source !== "autopilot").map((a) => actionItem(a, rows.costs)),
    ...pilotItems(pilot, rows),
    ...approvals,
    ...changes,
  ].sort(
    (a, b) =>
      a.priority - b.priority ||
      b.createdAt.localeCompare(a.createdAt) ||
      a.key.localeCompare(b.key),
  );
}

/** The one number of pending decisions (D8, CA5). */
export const queueCount = (items: readonly unknown[]) => items.length;
