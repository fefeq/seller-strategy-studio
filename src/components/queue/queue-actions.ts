// What each kind of item offers (diseño, table of buttons): one description read by the book, the card and the
// keyboard, so both widths decide the same way. Only the buttons that the decider of that kind really has.
import { useRef, useState } from "react";
import type { QueueEngine } from "@/components/queue/use-queue-decisions";
import { useResolve } from "@/components/suggestions";
import { executeKind } from "@/components/strategy-execute";
import { useMe } from "@/hooks/use-me";
import type { QueueItem, SuggestionRow } from "@/lib/decision-queue";
import { actionTool } from "@/lib/json";
import { SETUP_QUESTION } from "@/lib/setup-questions";
import {
  canAcceptStrategy,
  isProposalWithChange,
  ONLY_LEADER_ACCEPTS,
  parseStrategy,
} from "@/lib/strategy-suggestions";

export type QueueButton = { label: string; run: () => void; disabled?: boolean };
export type QueueActions = {
  primary: QueueButton;
  no?: QueueButton;
  later?: QueueButton;
  /** «Resolver con el agente»: not a decision. */
  extra?: QueueButton;
  /** A question that must be answered with the mouse or the finger, never with ↵ or a swipe. */
  noShortcuts?: boolean;
};

export function useQueueActions(engine: QueueEngine) {
  const resolve = useResolve();
  const roles = useMe().data?.roles ?? [];
  const reasons = useRef<Record<string, string>>({});
  const [removed, setRemoved] = useState<Record<string, ReadonlySet<string>>>({});
  const [completing, setCompleting] = useState<SuggestionRow | null>(null);

  const removedOf = (key: string): ReadonlySet<string> => removed[key] ?? new Set();
  const toggleStep = (key: string, id: string) =>
    setRemoved((all) => {
      const next = new Set(all[key]);
      if (!next.delete(id)) next.add(id);
      return { ...all, [key]: next };
    });

  function actionsFor(item: QueueItem): QueueActions {
    const decide = engine.decide;
    if (item.kind === "suggestion") {
      const row = item.row;
      const strategy = parseStrategy(row.strategy);
      const form = executeKind(row);
      const reason = () => (strategy ? reasons.current[row.id] : undefined);
      const say = (verdict: "yes" | "no" | "later") => () =>
        decide(item, { verdict, reason: reason() });
      const rest = {
        later: { label: "Más tarde", run: say("later") },
        no: { label: "Descartar", run: say("no") },
      };
      const answer = () => {
        engine.claim(item.key);
        resolve(row);
      };
      // CA9: a question is answered, never marked as done.
      if (row.detector === SETUP_QUESTION)
        return { primary: { label: "Responder con el agente", run: answer }, ...rest };
      // specs/bucle-visible D5, P16: a review proposal with a change is one decision. Aplicar · Rechazar · Más tarde.
      if (isProposalWithChange(row.strategy) && canAcceptStrategy(roles, row.strategy))
        return {
          primary: { label: "Aplicar", run: say("yes") },
          later: rest.later,
          no: { label: "Rechazar", run: say("no") },
        };
      const extra = { label: "Resolver con el agente", run: answer };
      // D26: who cannot create the proposal can postpone or dismiss, not accept.
      if (!canAcceptStrategy(roles, row.strategy))
        return {
          primary: { label: ONLY_LEADER_ACCEPTS, disabled: true, run: () => {} },
          ...rest,
          extra,
        };
      return {
        primary: form
          ? {
              label: "Abrir y completar",
              run: () => {
                engine.claim(item.key);
                setCompleting(row);
              },
            }
          : {
              label: strategy
                ? "Aceptar"
                : actionTool(row.action)
                  ? "Aprobar y hacer"
                  : "Marcar como hecha",
              run: say("yes"),
            },
        ...rest,
        extra,
      };
    }
    if (item.kind === "action")
      return {
        primary: { label: "Confirmar acción", run: () => decide(item, { verdict: "yes" }) },
        no: { label: "Descartar acción", run: () => decide(item, { verdict: "no" }) },
      };
    if (item.kind === "pilot") {
      const out = item.steps.filter((s) => removedOf(item.key).has(s.id)).map((s) => s.id);
      const n = item.steps.length - out.length;
      return {
        primary: {
          label: n ? `Confirmar ${n} ${n === 1 ? "paso" : "pasos"}` : "Quita menos pasos o cancela",
          disabled: !n,
          run: () => decide(item, { verdict: "yes", removed: out }),
        },
        no: { label: "Cancelar todo", run: () => decide(item, { verdict: "no" }) },
      };
    }
    if (item.kind === "change" && engine.asking.has(item.key))
      return {
        primary: {
          label: "Sustituir",
          run: () => decide(item, { verdict: "yes", overwrite: true }),
        },
        // D15 (2): «Dejar el actual» rejects the change; the item leaves and does not come back without new data.
        no: { label: "Dejar el actual", run: () => decide(item, { verdict: "no" }) },
        noShortcuts: true,
      };
    // D23: a stage change moves a deal. Only a deliberate click, and only knowing which deal and where.
    const stage = item.kind === "approval" && item.approval.kind === "stage_change";
    const unreadable =
      item.kind === "approval" && !!item.move && (!item.move.deal || !item.move.stage);
    const manual = item.kind === "change" && item.change.op === "manual";
    return {
      noShortcuts: stage,
      primary: {
        label: manual ? "Lo hice a mano" : "Aplicar",
        disabled: unreadable,
        run: () => decide(item, { verdict: "yes" }),
      },
      no: { label: "Rechazar", run: () => decide(item, { verdict: "no" }) },
    };
  }

  return {
    actionsFor,
    removedOf,
    toggleStep,
    setReason: (id: string, v: string) => (reasons.current[id] = v),
    reasonOf: (id: string) => reasons.current[id],
    completing,
    closeForm: () => setCompleting(null),
  };
}

export type QueueActionsApi = ReturnType<typeof useQueueActions>;
