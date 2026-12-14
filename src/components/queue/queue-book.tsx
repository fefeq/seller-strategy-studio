// «A · Libro» (md and up): every row is a whole decision in five columns; the detail beside it. ↑↓ move, ↵ the main
// button, E no, H later (Z, undo, lives in QueueView: it also works when the last row has just left).
import { useEffect } from "react";
import type { QueueActionsApi, QueueButton } from "@/components/queue/queue-actions";
import { QueueWhy } from "@/components/queue/queue-why";
import { SignalGroupBlock } from "@/components/queue/signal-group";
import type { QueueEngine } from "@/components/queue/use-queue-decisions";
import {
  CausalBadges,
  DraftBox,
  OutcomeCapture,
  PRIORITY_DOT,
  ageLabel,
} from "@/components/suggestions";
import { Button } from "@/components/ui/button";
import { causalChain } from "@/lib/daily-queue";
import { PRIORITY_LABEL, type QueueItem } from "@/lib/decision-queue";
import { actionTool } from "@/lib/json";
import { originLabel } from "@/lib/suggestion-signal";

// Columns follow the width of the list, not of the window: Urgencia · Qué · De dónde · Gasta · Hace.
const COLS =
  "grid grid-cols-[7rem_minmax(0,1fr)_6.5rem] items-center gap-3 px-3 @[40rem]:grid-cols-[7.375rem_minmax(0,1fr)_9.375rem_7.75rem_4rem]";
const WIDE = "hidden @[40rem]:block";

const optionId = (key: string) => `queue-option-${key}`;

const spokenSpend = (i: QueueItem) => (i.spend.spends ? `gasta ${i.spend.text}` : "no gasta");
const since = (iso: string) => {
  const age = ageLabel(iso);
  return age === "ahora" ? "ahora mismo" : `hace ${age}`;
};

const proposer = (i: QueueItem) =>
  i.kind === "change" && i.proposedBy ? `Propuesto por ${i.proposedBy}` : null;

function QueueRow({ item, on, onSelect }: { item: QueueItem; on: boolean; onSelect: () => void }) {
  return (
    <div
      id={optionId(item.key)}
      role="option"
      aria-selected={on}
      aria-label={[
        PRIORITY_LABEL[item.priority],
        item.title,
        originLabel(item),
        proposer(item),
        spokenSpend(item),
        since(item.createdAt),
      ]
        .filter(Boolean)
        .join(", ")}
      onClick={onSelect}
      className={`${COLS} relative min-h-13 cursor-pointer border-b border-hairline py-1 text-sm last:border-b-0 ${on ? "bg-paper-sunk" : "hover:bg-paper-sunk/60"}`}
    >
      {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-primary" />}
      <span className="flex min-w-0 items-center gap-2 text-xs">
        <span
          aria-hidden
          className={`size-2 shrink-0 rounded-full ${PRIORITY_DOT[item.priority]}`}
        />
        <span className={item.priority === 1 ? "font-medium text-state-alarm" : "text-ink-mid"}>
          {PRIORITY_LABEL[item.priority]}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{item.title}</span>
        <span className="block truncate text-meta @[40rem]:hidden">{originLabel(item)}</span>
        {proposer(item) && <span className="block truncate text-meta">{proposer(item)}</span>}
      </span>
      <span className={`${WIDE} truncate text-ink-mid`}>{originLabel(item)}</span>
      <span
        className={`truncate text-right tabular-nums ${item.spend.spends ? "" : "text-ink-mid"}`}
      >
        {item.spend.text}
      </span>
      <span className={`${WIDE} whitespace-nowrap text-right tabular-nums text-ink-mid`}>
        {ageLabel(item.createdAt)}
      </span>
    </div>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden
      className="ml-2 rounded border border-current/30 px-1 font-mono text-xs leading-4 opacity-70"
    >
      {children}
    </kbd>
  );
}

function Detail({
  item,
  items,
  whereOf,
  api,
  engine,
  where,
}: {
  item: QueueItem;
  items: QueueItem[];
  whereOf: (item: QueueItem) => string | null;
  api: QueueActionsApi;
  engine: QueueEngine;
  where: string | null;
}) {
  const a = api.actionsFor(item);
  const causal = item.kind === "suggestion" ? causalChain(item.row) : null;
  const handled = item.kind === "suggestion" && !item.row.strategy && !!actionTool(item.row.action);
  const button = (
    b: QueueButton | undefined,
    variant: "default" | "outline" | "ghost",
    key?: string,
  ) =>
    b && (
      <Button
        variant={variant}
        disabled={b.disabled}
        onClick={b.run}
        aria-keyshortcuts={a.noShortcuts ? undefined : key === "↵" ? "Enter" : key}
      >
        {b.label}
        {key && !a.noShortcuts && <Kbd>{key}</Kbd>}
      </Button>
    );
  return (
    <section
      aria-label="Detalle de la decisión"
      // With «Ver cuáles» open the panel grows with its list, so what stays out is never cut off.
      className="max-h-[calc(100vh-15rem)] min-w-0 overflow-y-auto p-6 has-[[data-group-open]]:max-h-none"
    >
      <p className={`eyebrow ${item.priority === 1 ? "text-state-alarm" : ""}`}>
        {[PRIORITY_LABEL[item.priority], item.origin, where].filter(Boolean).join(" · ")}
        {handled ? " · Nokko lo hace por ti" : ""}
      </p>
      <CausalBadges c={causal} className="mt-2" />
      <h2 className="mt-2 break-words font-sans text-xl font-semibold leading-tight">
        {item.title}
      </h2>
      <QueueWhy item={item} api={api} asking={engine.asking.has(item.key)} />
      {causal?.draftMessage && <DraftBox key={item.id} id={item.id} draft={causal.draftMessage} />}
      {causal && <OutcomeCapture key={`o-${item.id}`} id={item.id} />}
      <div data-tour="inbox-decide" className="mt-5 flex flex-wrap gap-2">
        {button(a.primary, "default", "↵")}
        {button(a.later, "outline", "H")}
        {button(a.no, "ghost", "E")}
        {button(a.extra, "outline")}
      </div>
      <SignalGroupBlock current={item} items={items} engine={engine} whereOf={whereOf} />
    </section>
  );
}

export function QueueBook({
  items,
  current,
  onSelect,
  api,
  engine,
  whereOf,
}: {
  items: QueueItem[];
  current: QueueItem;
  onSelect: (key: string) => void;
  api: QueueActionsApi;
  engine: QueueEngine;
  whereOf: (item: QueueItem) => string | null;
}) {
  function move(delta: number) {
    const i = items.findIndex((x) => x.key === current.key);
    const next = items[Math.max(0, Math.min(items.length - 1, i + delta))]!;
    onSelect(next.key);
    document.getElementById(optionId(next.key))?.scrollIntoView?.({ block: "nearest" });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || api.completing) return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (document.querySelector('[role="dialog"],[role="alertdialog"]')) return;
      const k = e.key.toLowerCase();
      const a = api.actionsFor(current);
      const press = (b: QueueButton | undefined) => {
        if (!b || b.disabled || a.noShortcuts) return;
        e.preventDefault();
        b.run();
      };
      if (e.key === "Enter") {
        // A focused button or link already answers Enter itself.
        if (!t?.closest("button,a,summary")) press(a.primary);
      } else if (k === "e") press(a.no);
      else if (k === "h") press(a.later);
      else if (e.key === "ArrowDown" || k === "j") {
        e.preventDefault();
        move(1);
      } else if (e.key === "ArrowUp" || k === "k") {
        e.preventDefault();
        move(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] overflow-hidden rounded-2xl border bg-card shadow-soft">
      <div className="@container flex min-w-0 flex-col border-r">
        <div aria-hidden className={`${COLS} border-b py-2`}>
          <span className="eyebrow">Urgencia</span>
          <span className="eyebrow">Qué espera tu decisión</span>
          <span className={`${WIDE} eyebrow`}>De dónde</span>
          <span className="eyebrow text-right">Gasta</span>
          <span className={`${WIDE} eyebrow text-right`}>Hace</span>
        </div>
        <div
          role="listbox"
          tabIndex={0}
          aria-label="Lo que espera tu decisión"
          aria-activedescendant={optionId(current.key)}
          className="max-h-[calc(100vh-20rem)] min-h-72 flex-1 overflow-y-auto"
        >
          {items.map((item) => (
            <QueueRow
              key={item.key}
              item={item}
              on={item.key === current.key}
              onSelect={() => onSelect(item.key)}
            />
          ))}
        </div>
        <p className="border-t px-3 py-2 text-meta">↑↓ para moverte · ↵ la principal · E no</p>
      </div>
      <Detail
        key={current.key}
        item={current}
        items={items}
        whereOf={whereOf}
        api={api}
        engine={engine}
        where={whereOf(current)}
      />
    </div>
  );
}
