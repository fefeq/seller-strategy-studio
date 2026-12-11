// One decision engine for both widths (specs/cola-unica CA7, S19): the item leaves at once, the server is only called
// when the 5 s window closes, and leaving the screen inside the window decides nothing. Every kind goes to its usual
// server decider; the browser never writes (ADR-002).
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  doneByHandStrategyChange,
  rejectStrategyChange,
} from "@/lib/strategy.functions";

export const UNDO_SECONDS = 5;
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
};

/** Sends one decision of one item to its server decider. Throws when it could not be sent. */
function useRunDecision() {
  const suggestion = useServerFn(decideSuggestion);
  const agent = useServerFn(decideAgentAction);
  const approval = useServerFn(decideApprovalNow);
  const apply = useServerFn(applyStrategyChange);
  const reject = useServerFn(rejectStrategyChange);
  const hand = useServerFn(doneByHandStrategyChange);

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

/** The word of the undo notice: what is about to happen, in the words of the button. */
function pendingWord(item: QueueItem, c: Choice): string {
  if (c.verdict === "later") return "Más tarde";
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

  const toggle = (set: typeof setHidden, key: string, on: boolean) =>
    set((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const noticeId = (key: string) => `queue:${key}`;

  function stop(key: string) {
    clearTimeout(timers.current.get(key)?.timer);
    timers.current.delete(key);
    setWaiting(timers.current.size);
    toast.dismiss(noticeId(key));
  }

  function undo(key?: string) {
    const target = key ?? [...timers.current.keys()].at(-1);
    if (!target || !timers.current.has(target)) return;
    stop(target);
    mine.current.delete(target);
    toggle(setHidden, target, false);
    onReturn(target);
  }

  const giveBack = (key: string) => {
    mine.current.delete(key);
    toggle(setHidden, key, false);
    onReturn(key);
  };

  async function commit(item: QueueItem, choice: Choice) {
    const key = item.key;
    stop(key);
    try {
      const o = await run(item, choice);
      if (o.results?.length) setResults((r) => [...r, ...o.results!]);
      if (o.needsConfirmation) {
        toggle(setAsking, key, true);
        giveBack(key);
      } else {
        if (o.tone === "error") toast.error(o.message);
        else if (o.tone === "info") toast(o.message);
        else toast.success(o.message);
        if (o.tone === "error") giveBack(key);
        if (item.kind === "suggestion" && choice.verdict === "yes") invalidateSetup(qc);
      }
    } catch (e) {
      toast.error(errorText(e));
      giveBack(key);
    }
    // The queue lives under «suggestions». A confirmed action, approval or change may have written anything.
    await qc.invalidateQueries(
      item.kind === "suggestion" ? { queryKey: ["suggestions"] } : undefined,
    );
    const stale = qc
      .getQueryCache()
      .findAll({ queryKey: QUEUE_KEY, type: "active" })
      .some((q) => q.state.status === "error");
    // Given back items are already visible; hiding them again would lose them.
    if (!mine.current.has(key) || !stale) toggle(setHidden, key, false);
    else unread.current.add(key);
  }

  /** Called after a good read: what was waiting for it shows whatever the read says. */
  const settle = useCallback(() => {
    if (!unread.current.size) return;
    const keys = [...unread.current];
    unread.current.clear();
    setHidden((prev) => new Set([...prev].filter((k) => !keys.includes(k))));
  }, []);

  function decide(item: QueueItem, choice: Choice) {
    const key = item.key;
    if (timers.current.has(key)) return;
    toggle(setAsking, key, false);
    toggle(setHidden, key, true);
    mine.current.add(key);
    const slot: { timer?: ReturnType<typeof setTimeout> } = {};
    timers.current.set(key, slot);
    setWaiting(timers.current.size);
    const text = `${pendingWord(item, choice)} · ${item.title}`;
    const count = (left: number) => {
      toast(text, {
        id: noticeId(key),
        description: `Se aplica en ${left} s`,
        duration: Infinity,
        // Below md the buttons live at the bottom: the notice goes up so it never covers them (CA8).
        position: window.innerWidth < 768 ? "top-center" : undefined,
        className: "!border-l-[3px] !border-l-primary",
        action: { label: "Deshacer", onClick: () => undo(key) },
      });
      slot.timer = setTimeout(() => {
        if (left > 1) count(left - 1);
        else void commit(item, choice);
      }, 1000);
    };
    count(UNDO_SECONDS);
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
    /** «Dejar el mío»: nothing is written and the change stays pending (D21). */
    keepMine: (key: string) => toggle(setAsking, key, false),
    decidedHere: (key: string) => mine.current.has(key),
    /** The person is closing it by another road (a form, the agent): its leaving is theirs too. */
    claim: (key: string) => void mine.current.add(key),
    decide,
    undo,
    settle,
  };
}

export type QueueEngine = ReturnType<typeof useQueueDecisions>;
