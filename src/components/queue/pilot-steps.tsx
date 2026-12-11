// The composite item of the pilot (D13, D14, D17): numbered steps with their cost, each one can be taken out and put
// back; nothing runs until the item is confirmed. A «ticket» between two ink rules, never a card inside a card.
import { Button } from "@/components/ui/button";
import { pilotTotal, type PilotStep } from "@/lib/decision-queue";

export function PilotSteps({
  steps,
  removed,
  onToggle,
}: {
  steps: PilotStep[];
  removed: ReadonlySet<string>;
  onToggle: (id: string) => void;
}) {
  const kept = steps.filter((s) => !removed.has(s.id));
  const total = pilotTotal(kept);
  const missing =
    total.unknown === 1
      ? "1 paso sin dato"
      : total.unknown
        ? `${total.unknown} pasos sin dato`
        : "";
  return (
    <div className="mt-4">
      <ol className="divide-y divide-hairline border-y border-ink">
        {steps.map((s, i) => {
          const out = removed.has(s.id);
          return (
            <li key={s.id} className="flex items-center gap-3 py-2">
              <span aria-hidden className="w-4 shrink-0 text-meta tabular-nums">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block break-words text-sm ${out ? "text-ink-faint line-through" : ""}`}
                >
                  {s.label}
                </span>
                <span className="block text-meta">
                  {out ? "quitado, se cancela al confirmar" : s.provider}
                </span>
              </span>
              <span
                className={`shrink-0 text-sm tabular-nums ${s.costs.length ? "font-medium" : "font-normal text-ink-mid"}`}
              >
                {s.cost}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="min-h-11 shrink-0 md:min-h-0"
                aria-label={`${out ? "Devolver" : "Quitar"} paso: ${s.label} (${s.cost})`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onToggle(s.id)}
              >
                {out ? "Devolver" : "Quitar"}
              </Button>
            </li>
          );
        })}
      </ol>
      {kept.length > 0 && (
        <p className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink py-2">
          <span className="text-sm font-medium">{total.label}</span>
          <span className="flex items-baseline gap-2">
            <span className="font-display text-xl tabular-nums">{total.amount}</span>
            {missing && <span className="text-meta">{missing}</span>}
          </span>
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {`${kept.length} de ${steps.length} pasos, ${total.label.toLowerCase()} ${total.amount}`}
      </p>
      <p className="mt-2 text-meta">Lo que gasta empieza cuando vencen los 5 s para deshacer.</p>
      <p className="text-meta">Cada costo sale del historial medido de tu empresa.</p>
    </div>
  );
}
