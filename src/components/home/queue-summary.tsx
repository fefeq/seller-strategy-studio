// «Hoy» of Inicio opens with the queue in one line (specs/cola-unica D9): how many wait, the most urgent in words and
// «Ver todas». The whole row is a link; nothing is decided here (CA12, CA17).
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
        <Skeleton className="h-8 w-10" />
        <Skeleton className="h-8 flex-1" />
      </div>
    );
  const items = data?.items ?? [];
  const count = queueCount(items);
  const partial = !data || isError || data.failed.length > 0;
  if (!count && !partial)
    return <p className={`${ROW} text-sm text-ink-mid`}>Nada espera tu decisión</p>;
  const first = items[0];
  return (
    <Link to="/inbox" className={`${ROW} hover:bg-paper-sunk`}>
      {first ? (
        <>
          <span className="metric shrink-0">
            {partial && <span className="mr-1 text-sm font-normal text-ink-mid">Al menos </span>}
            {count}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">
              {count === 1 ? "espera tu decisión" : "esperan tu decisión"}
            </span>
            <span className="block truncate text-meta">
              <span className={first.priority === 1 ? "font-medium text-state-alarm" : ""}>
                {PRIORITY_LABEL[first.priority]}
              </span>
              {" · "}
              {first.title}
            </span>
          </span>
        </>
      ) : (
        <span className="min-w-0 flex-1 text-sm">No pude leer todo lo que espera tu decisión</span>
      )}
      <span className="shrink-0 text-sm font-medium text-accent-text">Ver todas →</span>
    </Link>
  );
}
