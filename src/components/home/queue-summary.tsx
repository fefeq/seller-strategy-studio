// «Hoy» of Inicio opens with the queue in one line (specs/cola-unica D9): the most urgent in words and «Ver todas»
// (how many is said by the card and the conclusion line, D15 V10). The whole row is a link; nothing is decided here (CA12, CA17).
import { Link } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { queueCount, PRIORITY_LABEL } from "@/lib/decision-queue";

const ROW = "mt-2 flex min-h-16 items-center gap-4 rounded-xl bg-paper-edge px-3 py-3";

export function QueueSummary() {
  const { data, isPending, isError } = useDecisionQueue();
  if (isPending)
    return (
      <div role="status" aria-label="Cargando lo que espera tu decisión" className={ROW}>
        <Skeleton className="h-8 flex-1" />
      </div>
    );
  const items = data?.items ?? [];
  const count = queueCount(items);
  const partial = !data || isError || data.failed.length > 0;
  if (!count && !partial)
    return <p className={`${ROW} text-sm text-ink-mid`}>Nada espera tu decisión</p>;
  const first = items[0];
  // specs/ui-amigable D15 (V10): the figure is said once, on the card and in the conclusion line; this row names the
  // most urgent in words and never repeats the number.
  return (
    <Link to="/inbox" className={`${ROW} hover:bg-paper-sunk`}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">
          {partial ? "No pude leer todo lo que espera tu decisión" : "Espera tu decisión"}
        </span>
        {first && (
          <span className="block truncate text-meta">
            <span className={first.priority === 1 ? "font-medium text-state-alarm" : ""}>
              {PRIORITY_LABEL[first.priority]}
            </span>
            {" · "}
            {first.title}
          </span>
        )}
      </span>
      <span className="shrink-0 text-sm font-medium text-accent-text">Ver todas →</span>
    </Link>
  );
}
