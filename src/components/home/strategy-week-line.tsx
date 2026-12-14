// specs/bucle-visible D10, diseno.md P1 (E1, E2, E3): above «Hoy» of Inicio, for Owner and Sales Leader only. With
// proposals of the Monday review, the whole row is a link to the first one: «Esto pasó: …» / «Proponemos: … · y N más →».
// Without them, a quiet line with the state of the review (no link). Loading inherits the skeleton of QueueSummary; when
// the read fails the line is not shown and the count of the queue goes on.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { canUseAdvisor } from "@/lib/advisor";
import { ASK_OWNER } from "@/lib/budget-copy";
import { strategyWeekLine } from "@/lib/strategy-weekly.functions";

const ROW =
  "mt-2 flex min-h-16 items-center gap-4 rounded-xl border border-accent-brand bg-paper-edge px-3 py-3";
const QUIET =
  "mt-2 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper-edge px-3 py-3";
export { ASK_OWNER };

export function StrategyWeekLine() {
  const { data: me } = useMe();
  const may = canUseAdvisor(me?.roles ?? []);
  const read = useServerFn(strategyWeekLine);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["strategy-week-line", me?.currentOrg?.org_id],
    enabled: may && !!me?.currentOrg?.org_id,
    queryFn: () => read(),
    staleTime: 60_000,
    // D15 (V6): a failed read hides the line; retrying would keep a skeleton on Inicio for seconds.
    retry: false,
  });
  if (!may || isError) return null;
  // D15 (V6): isLoading, not isPending: a read that is off (no org yet) must not keep the skeleton forever.
  if (isLoading)
    return (
      <div role="status" aria-label="Cargando la revisión de estrategia" className={QUIET}>
        <Skeleton className="h-8 flex-1" />
      </div>
    );
  if (!data) return null;
  if (data.kind === "status")
    return (
      <p className={`${QUIET} text-sm text-ink-mid`}>
        <span>{data.text}</span>
        {data.status === "paused_cap" &&
          (data.owner ? (
            <Link
              to="/integrations"
              hash="tope-ia"
              className="font-medium text-accent-text underline-offset-4 hover:underline"
            >
              Ver el tope
            </Link>
          ) : (
            <span>{ASK_OWNER}</span>
          ))}
      </p>
    );
  return (
    <Link to="/inbox" search={{ item: data.first.key }} className={`${ROW} hover:bg-paper-sunk`}>
      <span className="min-w-0 flex-1">
        {data.happened[0] && (
          <span className="block truncate text-meta">Esto pasó: {data.happened[0]}</span>
        )}
        <span className="block text-base font-semibold">
          Proponemos: {data.first.title}
          {data.more > 0 && <span className="font-normal text-ink-mid"> · y {data.more} más</span>}
        </span>
      </span>
      <span aria-hidden className="shrink-0 text-sm font-medium text-accent-text">
        →
      </span>
    </Link>
  );
}
