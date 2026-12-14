// Below md: one card at a time with word buttons pinned above the bottom bar (CA8). The card says in a short record
// what the columns of the book say.
import type { QueueActions, QueueActionsApi, QueueButton } from "@/components/queue/queue-actions";
import { QueueWhy } from "@/components/queue/queue-why";
import { SignalGroupBlock } from "@/components/queue/signal-group";
import type { QueueEngine } from "@/components/queue/use-queue-decisions";
import { CausalBadges, ageLabel } from "@/components/suggestions";
import { SwipeDeck } from "@/components/swipe-deck";
import { Button } from "@/components/ui/button";
import { causalChain } from "@/lib/daily-queue";
import { PRIORITY_LABEL, type QueueItem } from "@/lib/decision-queue";
import { originLabel } from "@/lib/suggestion-signal";

function gestures(item: QueueItem, a: QueueActions) {
  if (item.kind === "pilot" || a.noShortcuts) return "Esta carta se decide con botones";
  if (a.primary.disabled) return "← no · ↑ más tarde";
  return a.later ? "→ sí · ← no · ↑ más tarde" : "→ sí · ← no";
}

function Face({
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
  const causal = item.kind === "suggestion" ? causalChain(item.row) : null;
  const extra = api.actionsFor(item).extra;
  return (
    <div className="p-5">
      <p className={`eyebrow ${item.priority === 1 ? "text-state-alarm" : ""}`}>
        {[PRIORITY_LABEL[item.priority], where].filter(Boolean).join(" · ")}
      </p>
      <CausalBadges c={causal} className="mt-2" />
      <h3 className="mt-2 break-words font-sans text-xl font-semibold leading-tight">
        {item.title}
      </h3>
      <dl className="mt-3 divide-y divide-hairline border-y border-hairline text-sm">
        {[
          ["De dónde", originLabel(item)],
          ["Gasta", item.spend.text],
          ["Hace", ageLabel(item.createdAt)],
        ].map(([term, value]) => (
          <div key={term} className="flex justify-between gap-3 py-1.5">
            <dt className="text-ink-mid">{term}</dt>
            <dd className="text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <QueueWhy item={item} api={api} asking={engine.asking.has(item.key)} card />
      {extra && (
        <button
          type="button"
          className="mt-3 min-h-11 text-sm text-ink-mid underline underline-offset-4 hover:text-ink"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={extra.run}
        >
          {extra.label}
        </button>
      )}
      <SignalGroupBlock current={item} items={items} engine={engine} whereOf={whereOf} card />
    </div>
  );
}

export function QueueDeck({
  items,
  total,
  api,
  engine,
  whereOf,
}: {
  items: QueueItem[];
  /** Every item seen on this visit, for «2 de 5». */
  total: number;
  api: QueueActionsApi;
  engine: QueueEngine;
  whereOf: (item: QueueItem) => string | null;
}) {
  const current = items[0]!;
  const a = api.actionsFor(current);
  const button = (b: QueueButton | undefined, variant: "default" | "outline", grow: string) =>
    b && (
      <Button
        variant={variant}
        disabled={b.disabled}
        onClick={b.run}
        className={`h-auto min-h-11 min-w-0 whitespace-normal px-3 py-2 leading-tight ${grow}`}
      >
        {b.label}
      </Button>
    );
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-3 flex items-center justify-between gap-3 text-meta">
        <span>{`${total - items.length + 1} de ${total}`}</span>
        <span className="text-right">{gestures(current, a)}</span>
      </div>
      <SwipeDeck
        items={items.map((item) => ({ id: item.key, item }))}
        labels={({ item }) => {
          const b = api.actionsFor(item);
          return {
            right: b.primary.disabled ? undefined : b.primary.label,
            left: b.no?.label,
            up: b.later?.label,
          };
        }}
        swipeable={({ item }) => item.kind !== "pilot" && !api.actionsFor(item).noShortcuts}
        render={({ item }) => (
          <Face
            item={item}
            items={items}
            whereOf={whereOf}
            api={api}
            engine={engine}
            where={whereOf(item)}
          />
        )}
        onSwipe={({ item }, dir) => {
          const b = api.actionsFor(item);
          const chosen = { right: b.primary, left: b.no, up: b.later }[dir];
          if (chosen && !chosen.disabled) chosen.run();
        }}
      />
      <div
        role="group"
        aria-label="Decidir"
        data-tour="inbox-decide"
        className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 mt-4 flex gap-2 border-t border-hairline bg-background py-3"
      >
        {button(a.no, "outline", "flex-1")}
        {button(a.later, "outline", "flex-1")}
        {button(a.primary, "default", "flex-[1.6]")}
      </div>
    </div>
  );
}
