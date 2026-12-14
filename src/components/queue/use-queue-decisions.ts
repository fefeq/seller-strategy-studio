// One decision engine for both widths (specs/cola-unica CA7, S19): the item leaves at once, the server is only called
// when the 5 s window closes, and leaving the screen inside the window decides nothing. Every kind goes to its usual
// server decider; the browser never writes (ADR-002).
import { createElement, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { invalidateSetup } from "@/hooks/setup-invalidation";
import { QUEUE_KEY } from "@/hooks/use-decision-queue";
import { SPENDING_READS } from "@/lib/agent/spend-confirm";
import { decideAgentAction, decideSuggestion } from "@/lib/agent.functions";
import { decideApprovalNow } from "@/lib/approvals.functions";
import type { QueueItem } from "@/lib/decision-queue";
import { errorText } from "@/lib/errors";
import {
  applyStrategyChange,
  applyStrategySuggestion,
  doneByHandStrategyChange,
  rejectStrategyChange,
  undoStrategyChange,
} from "@/lib/strategy.functions";
import {
  evidenceLink,
  isProposalWithChange,
  MAX_REASON,
  parseStrategy,
} from "@/lib/strategy-suggestions";
import { shortDateTimeLocal } from "@/lib/strategy-weekly";

/** specs/bucle-visible D7, D15 (1): optional reasons offered when rejecting a review proposal; ignoring them costs nothing. */
export const REJECT_CHIPS = ["No aplica", "No es prioridad", "Dato equivocado"] as const;

/** A review proposal with a change: «Aplicar» is one server action (D5). */
const isProposal = (item: QueueItem) =>
  item.kind === "suggestion" && isProposalWithChange(item.row.strategy);

export const UNDO_SECONDS = 5;
/** Second line of the notice when a suggestion is accepted (specs/sugerencia-resultado, Varo «Textos clave»). */
export const OUTCOME_HINT = "Cuando sepas cómo salió, márcalo en «¿Cómo salió?».";
const ELSEWHERE = "Ya se decidió en otro lugar";

export type Verdict = "yes" | "no" | "later";
export type Choice = {
  verdict: Verdict;
  reason?: string;
  /** Pilot steps taken out: they are cancelled when the rest is confirmed (D17). */
  removed?: readonly string[];
  /** Only after the person's yes to «¿Sustituir…?» (S17). */
  overwrite?: boolean;
};
export type PaidResult = { id: string; title: string; text: string };
type Outcome = {
  tone: "success" | "error" | "info";
  message: string;
  results?: PaidResult[];
  needsConfirmation?: boolean;
  /** The queue item that must ask «¿Sustituir…?» (the change the proposal created), when not this one. */
  askKey?: string;
  /** D9, P5: an applied strategy change, undoable until then. */
  applied?: { changeId: string; undoUntil: string | null; link: string | null };
};

/** What decideSuggestionCore answers, without an error, when someone else got there first. */
const HANDLED = "Ya estaba gestionada";
const groupKey = (detector: string) => `group:${detector}`;

/** Sends one decision of one item to its server decider. Throws when it could not be sent. */
function useRunDecision() {
  const suggestion = useServerFn(decideSuggestion);
  const agent = useServerFn(decideAgentAction);
  const approval = useServerFn(decideApprovalNow);
  const apply = useServerFn(applyStrategyChange);
  const reject = useServerFn(rejectStrategyChange);
  const hand = useServerFn(doneByHandStrategyChange);
  const applySuggestion = useServerFn(applyStrategySuggestion);

  async function oneAction(
    id: string,
    tool: string | null,
    title: string,
    decision: "confirm" | "cancel",
  ): Promise<Outcome> {
    const r = await agent({ data: { id, decision } });
    if (r.status === "failed") return { tone: "error", message: String(r.result ?? "") };
    const wanted = decision === "confirm" ? "confirmed" : "cancelled";
    if (r.status !== wanted) return { tone: "info", message: ELSEWHERE };
    const text = typeof r.result === "string" ? r.result : "";
    const paid =
      decision === "confirm" && !!tool && (SPENDING_READS as readonly string[]).includes(tool);
    return {
      tone: "success",
      message: decision === "confirm" ? `Hecho: ${title}` : `Cancelado: ${title}`,
      results: paid && text ? [{ id, title, text }] : [],
    };
  }

  return async function run(item: QueueItem, c: Choice): Promise<Outcome> {
    if (item.kind === "suggestion" && c.verdict === "yes" && isProposal(item)) {
      const reason = c.reason?.trim();
      const r = await applySuggestion({ data: { id: item.id, ...(reason ? { reason } : {}) } });
      const m = parseStrategy(item.row.strategy);
      const link = m?.change ? evidenceLink(m.change.table, m.change.id ?? "") : null;
      if (r.ok)
        return {
          tone: "success",
          message: r.message,
          applied: { changeId: r.changeId, undoUntil: r.undoUntil, link },
        };
      if (r.code === "needs_confirmation" && r.changeId)
        return {
          tone: "info",
          message: "Falta tu confirmación",
          needsConfirmation: true,
          askKey: `c:${r.changeId}`,
        };
      return { tone: "error", message: r.message };
    }
    if (item.kind === "suggestion") {
      const decision =
        c.verdict === "yes" ? "approve" : c.verdict === "no" ? "dismiss" : ("snooze" as const);
      const reason = c.reason?.trim();
      const r = await suggestion({
        data: { id: item.id, decision, ...(reason ? { reason } : {}) },
      });
      return { tone: "success", message: r.message };
    }
    if (item.kind === "action")
      return oneAction(
        item.id,
        item.action.tool,
        item.title,
        c.verdict === "yes" ? "confirm" : "cancel",
      );
    if (item.kind === "pilot") {
      const removed = new Set(c.verdict === "yes" ? c.removed : item.steps.map((s) => s.id));
      const outcomes: Outcome[] = [];
      // D17: what was taken out is cancelled first; if one cannot be, nothing else is confirmed.
      for (const s of item.steps.filter((x) => removed.has(x.id))) {
        const cancelled = await oneAction(s.id, null, s.label, "cancel").catch(() => null);
        if (cancelled?.tone !== "success")
          return {
            tone: "error",
            message: `No pude quitar «${s.label}». No he confirmado ningún paso.`,
          };
        outcomes.push(cancelled);
      }
      for (const s of item.steps.filter((x) => !removed.has(x.id)))
        outcomes.push(await oneAction(s.id, s.tool, s.label, "confirm"));
      const bad = outcomes.find((o) => o.tone === "error");
      if (bad) return { ...bad, results: outcomes.flatMap((o) => o.results ?? []) };
      const done = item.steps.length - removed.size;
      return {
        tone: "success",
        message: done ? `Hecho: ${item.title}` : `Cancelado: ${item.title}`,
        results: outcomes.flatMap((o) => o.results ?? []),
      };
    }
    if (item.kind === "approval") {
      const r = await approval({
        data: { id: item.id, decision: c.verdict === "yes" ? "apply" : "skip" },
      });
      if (r.ya_decidida) return { tone: "info", message: ELSEWHERE };
      if (r.estado === "pending")
        return { tone: "error", message: r.mensaje ?? "No se pudo decidir la aprobación." };
      return {
        tone: "success",
        message: r.mensaje ?? (c.verdict === "yes" ? "Aplicado" : "Rechazado"),
      };
    }
    const id = item.id;
    const r =
      c.verdict !== "yes"
        ? await reject({ data: { id } })
        : item.change.op === "manual"
          ? await hand({ data: { id } })
          : await apply({ data: { id, ...(c.overwrite ? { overwrite: true } : {}) } });
    if (!r.ok && "code" in r && r.code === "needs_confirmation")
      return { tone: "info", message: "Falta tu confirmación", needsConfirmation: true };
    return { tone: r.ok ? "success" : "error", message: r.message };
  };
}

const many = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

/** One notice for the whole group: what was done, what someone else had handled, and what failed. */
function groupNotice(
  verdict: "yes" | "no",
  total: number,
  handled: number,
  errors: unknown[],
  notes: string,
) {
  const done = total - handled - errors.length;
  const already = handled
    ? `${many(handled, "ya estaba gestionada", "ya estaban gestionadas")}.`
    : "";
  const failedText = errors.length
    ? `${many(errors.length, "no se pudo", "no se pudieron")}: ${errorText(errors[0])}`
    : "";
  // Below md the buttons live at the bottom: like the countdown, the result goes up.
  const options = {
    ...(window.innerWidth < 768 ? { position: "top-center" as const } : {}),
    ...(notes ? { description: notes } : {}),
  };
  const say = (show: (text: string, o?: typeof options) => void, text: string) =>
    Object.keys(options).length ? show(text, options) : show(text);
  if (done === total)
    say(
      toast.success,
      `${verdict === "yes" ? "Aprobaste" : "Descartaste"} ${many(total, "sugerencia", "sugerencias")}.`,
    );
  else if (done)
    say(
      toast,
      [
        `${verdict === "yes" ? "Aprobaste" : "Descartaste"} ${done} de ${total}.`,
        already,
        failedText,
      ]
        .filter(Boolean)
        .join(" "),
    );
  else if (!errors.length) say(toast, `Las ${total} ya estaban gestionadas.`);
  else {
    const verb = verdict === "yes" ? "aprobar" : "descartar";
    say(
      toast.error,
      handled
        ? `No pude ${verb} ninguna. ${already} ${failedText}`
        : `No pude ${verb} las ${total} sugerencias: ${errorText(errors[0])}`,
    );
  }
}

/** The word of the undo notice: what is about to happen, in the words of the button. */
function pendingWord(item: QueueItem, c: Choice): string {
  if (c.verdict === "later") return "Más tarde";
  if (isProposal(item)) return c.verdict === "yes" ? "Aplicando" : "Rechazado";
  if (item.kind === "suggestion") return c.verdict === "yes" ? "Aprobado" : "Descartado";
  if (item.kind === "action") return c.verdict === "yes" ? "Confirmado" : "Cancelado";
  if (item.kind === "pilot") {
    if (c.verdict !== "yes") return "Cancelado";
    const n = item.steps.length - (c.removed?.length ?? 0);
    return n === 1 ? "Confirmado 1 paso" : `Confirmados ${n} pasos`;
  }
  if (c.verdict !== "yes") return "Rechazado";
  return item.kind === "change" && item.change.op === "manual" ? "Hecho a mano" : "Aplicado";
}

export function useQueueDecisions(onReturn: (key: string) => void) {
  const qc = useQueryClient();
  const run = useRunDecision();
  const suggestion = useServerFn(decideSuggestion);
  const navigate = useNavigate();
  const undoChange = useServerFn(undoStrategyChange);
  /** Chips chosen while a rejection waits in its window (D7). */
  const chips = useRef(new Map<string, Set<string>>());
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [results, setResults] = useState<PaidResult[]>([]);
  /** Changes waiting for the yes to overwrite what a person wrote. */
  const [asking, setAsking] = useState<ReadonlySet<string>>(new Set());
  const [waiting, setWaiting] = useState(0);
  const timers = useRef(new Map<string, { timer?: ReturnType<typeof setTimeout> }>());
  /** Keys decided here, so their leaving is not read as «decided elsewhere». */
  const mine = useRef(new Set<string>());
  /** Decided and answered, but no good read since: they stay out. */
  const unread = useRef(new Set<string>());
  /** A group window holds several items under one key. */
  const groups = useRef(new Map<string, string[]>());

  const toggle = (set: typeof setHidden, key: string, on: boolean) =>
    set((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const noticeId = (key: string) => `queue:${key}`;

  function stop(key: string, keepNotice = false) {
    clearTimeout(timers.current.get(key)?.timer);
    timers.current.delete(key);
    setWaiting(timers.current.size);
    if (!keepNotice) toast.dismiss(noticeId(key));
  }

  /** P5: one notice for an applied change, the same id as the countdown, with its undo limit. */
  function appliedNotice(key: string, a: NonNullable<Outcome["applied"]>) {
    toast.success("Estrategia actualizada", {
      id: noticeId(key),
      description: a.undoUntil
        ? `Puedes deshacerlo hasta el ${shortDateTimeLocal(a.undoUntil)}`
        : undefined,
      duration: 10_000,
      action: {
        label: "Deshacer",
        onClick: () => {
          void undoChange({ data: { id: a.changeId } })
            .then((r) => (r.ok ? toast.success(r.message) : toast.error(r.message)))
            .catch((e: unknown) => toast.error(errorText(e)))
            .finally(() => {
              void qc.invalidateQueries();
            });
        },
      },
      ...(a.link
        ? {
            cancel: {
              label: "Ver en Estrategia",
              onClick: () => void navigate({ href: a.link! }),
            },
          }
        : {}),
    });
  }

  function undo(key?: string) {
    const target = key ?? [...timers.current.keys()].at(-1);
    if (!target || !timers.current.has(target)) return;
    stop(target);
    chips.current.delete(target);
    const keys = groups.current.get(target) ?? [target];
    groups.current.delete(target);
    for (const k of keys) {
      mine.current.delete(k);
      toggle(setHidden, k, false);
    }
    // The first one is the one that was open.
    onReturn(keys[0]!);
  }

  const giveBack = (key: string) => {
    mine.current.delete(key);
    toggle(setHidden, key, false);
    onReturn(key);
  };

  async function commit(item: QueueItem, choice: Choice) {
    const key = item.key;
    const proposal = isProposal(item);
    stop(key, proposal && choice.verdict === "yes");
    const picked = [...(chips.current.get(key) ?? [])];
    chips.current.delete(key);
    const reason = [...picked, choice.reason?.trim()]
      .filter(Boolean)
      .join(" · ")
      .slice(0, MAX_REASON);
    try {
      const o = await run(item, { ...choice, ...(reason ? { reason } : {}) });
      if (o.results?.length) setResults((r) => [...r, ...o.results!]);
      if (o.needsConfirmation) {
        if (proposal) toast.dismiss(noticeId(key));
        toggle(setAsking, o.askKey ?? key, true);
        giveBack(key);
        // The question lives on the change the proposal created: it is the item to open.
        if (o.askKey) onReturn(o.askKey);
      } else if (o.applied) {
        appliedNotice(key, o.applied);
        invalidateSetup(qc);
      } else {
        if (proposal) toast.dismiss(noticeId(key));
        if (o.tone === "error") toast.error(o.message);
        else if (o.tone === "info") toast(o.message);
        // specs/sugerencia-resultado (Maga): an accepted suggestion says where its outcome is marked later.
        else if (item.kind === "suggestion" && choice.verdict === "yes")
          toast.success(o.message, { description: OUTCOME_HINT });
        else toast.success(o.message);
        if (o.tone === "error") giveBack(key);
        if (item.kind === "suggestion" && choice.verdict === "yes") invalidateSetup(qc);
      }
    } catch (e) {
      if (proposal) toast.dismiss(noticeId(key));
      toast.error(errorText(e));
      giveBack(key);
    }
    // The queue lives under «suggestions». A confirmed action, approval or change (also one applied from a
    // proposal) may have written anything.
    const stale = await reread(item.kind === "suggestion" && !proposal);
    // Given back items are already visible; hiding them again would lose them.
    if (!mine.current.has(key) || !stale) toggle(setHidden, key, false);
    else unread.current.add(key);
  }

  /** Reads again what a decision touched; true when the queue could not be read. */
  async function reread(onlySuggestions: boolean) {
    await qc.invalidateQueries(onlySuggestions ? { queryKey: ["suggestions"] } : undefined);
    return qc
      .getQueryCache()
      .findAll({ queryKey: QUEUE_KEY, type: "active" })
      .some((q) => q.state.status === "error");
  }

  /** CA3: one server decision per item, in turn; one that fails never stops the rest. */
  async function commitGroup(key: string, items: QueueItem[], verdict: "yes" | "no") {
    stop(key);
    groups.current.delete(key);
    const failed = new Set<string>();
    let handled = 0;
    const errors: unknown[] = [];
    const notes = new Set<string>();
    for (const item of items) {
      try {
        const r = await suggestion({
          data: { id: item.id, decision: verdict === "yes" ? "approve" : "dismiss" },
        });
        if (r.message === HANDLED) {
          failed.add(item.key);
          handled++;
        }
        // «Hecho. …» may say what else happened (sent to Aprobaciones).
        else if (r.message.startsWith("Hecho. ")) notes.add(r.message.slice(7));
      } catch (e) {
        failed.add(item.key);
        errors.push(e);
      }
    }
    groupNotice(verdict, items.length, handled, errors, [...notes].join(" · "));
    const done = items.length - failed.size;
    if (verdict === "yes" && done) invalidateSetup(qc);
    const stale = await reread(true);
    for (const item of items) {
      if (failed.has(item.key)) mine.current.delete(item.key);
      if (stale && !failed.has(item.key)) unread.current.add(item.key);
      else toggle(setHidden, item.key, false);
    }
  }

  /** Called after a good read: what was waiting for it shows whatever the read says. */
  const settle = useCallback(() => {
    if (!unread.current.size) return;
    const keys = [...unread.current];
    unread.current.clear();
    setHidden((prev) => new Set([...prev].filter((k) => !keys.includes(k))));
  }, []);

  /** The 5 s window: one notice under `key` with «Deshacer»; `apply` runs only when it closes. */
  function countdown(
    key: string,
    text: string,
    apply: () => void,
    description: (left: number, redraw: () => void) => ReactNode = (left) =>
      `Se aplica en ${left} s`,
  ) {
    const slot: { timer?: ReturnType<typeof setTimeout> } = {};
    timers.current.set(key, slot);
    setWaiting(timers.current.size);
    let shownLeft = UNDO_SECONDS;
    const count = (left: number, schedule = true) => {
      shownLeft = left;
      toast(text, {
        id: noticeId(key),
        description: description(left, () => count(shownLeft, false)),
        duration: Infinity,
        // Below md the buttons live at the bottom: the notice goes up so it never covers them (CA8).
        position: window.innerWidth < 768 ? "top-center" : undefined,
        className: "!border-l-[3px] !border-l-primary",
        action: { label: "Deshacer", onClick: () => undo(key) },
      });
      if (!schedule) return;
      slot.timer = setTimeout(() => {
        if (left > 1) count(left - 1);
        else apply();
      }, 1000);
    };
    count(UNDO_SECONDS);
  }

  function decide(item: QueueItem, choice: Choice) {
    const key = item.key;
    if (timers.current.has(key)) return;
    toggle(setAsking, key, false);
    toggle(setHidden, key, true);
    mine.current.add(key);
    const withChips = isProposal(item) && choice.verdict === "no";
    const toggleChip = (chip: string, redraw: () => void) => {
      const set = chips.current.get(key) ?? new Set<string>();
      if (!set.delete(chip)) set.add(chip);
      chips.current.set(key, set);
      redraw();
    };
    // D7: «Se aplica en N s · Si quieres, dinos por qué:» and the chips, each one pressed or not.
    const withReasons = (left: number, redraw: () => void) =>
      createElement(
        "span",
        { className: "block" },
        `Se aplica en ${left} s · Si quieres, dinos por qué:`,
        createElement(
          "span",
          { className: "mt-2 flex flex-wrap gap-2" },
          ...REJECT_CHIPS.map((chip) =>
            createElement(
              "button",
              {
                key: chip,
                type: "button",
                "aria-pressed": chips.current.get(key)?.has(chip) ?? false,
                onClick: () => toggleChip(chip, redraw),
                className:
                  "min-h-11 rounded-full border px-3 text-xs aria-pressed:border-primary aria-pressed:bg-primary/10 md:min-h-8",
              },
              chip,
            ),
          ),
        ),
      );
    countdown(
      key,
      `${pendingWord(item, choice)} · ${item.title}`,
      () => void commit(item, choice),
      withChips ? withReasons : undefined,
    );
  }

  /** CA3: the group of one signal leaves at once, with one notice and one undo (P5). */
  function decideGroup(detector: string, items: QueueItem[], verdict: "yes" | "no") {
    const key = groupKey(detector);
    if (timers.current.has(key) || !items.length) return;
    groups.current.set(
      key,
      items.map((i) => i.key),
    );
    for (const i of items) {
      toggle(setHidden, i.key, true);
      mine.current.add(i.key);
    }
    countdown(
      key,
      `${verdict === "yes" ? "Aprobadas" : "Descartadas"} ${items.length}`,
      () => void commitGroup(key, items, verdict),
    );
  }

  // Leaving the screen inside the window decides nothing (T15).
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const [key, slot] of pending) {
        clearTimeout(slot.timer);
        toast.dismiss(`queue:${key}`);
      }
      pending.clear();
    };
  }, []);

  return {
    hidden,
    /** Decisions still inside their window. */
    waiting,
    results,
    closeResult: (id: string) => setResults((r) => r.filter((x) => x.id !== id)),
    asking,
    decidedHere: (key: string) => mine.current.has(key),
    /** The person is closing it by another road (a form, the agent): its leaving is theirs too. */
    claim: (key: string) => void mine.current.add(key),
    decide,
    decideGroup,
    /** A group of this signal is still inside its window. */
    pendingGroup: (detector: string) => timers.current.has(groupKey(detector)),
    undo,
    settle,
  };
}

export type QueueEngine = ReturnType<typeof useQueueDecisions>;
