// specs/sugerencia-resultado (F-024, D4, D10, CA3; Varo «Métricas → Rendimiento»): counts of the outcomes marked on
// accepted suggestions in the selected quarter, read only as aggregates (suggestion_outcome_counts). Dot + word +
// tabular count (P10); never a percentage or a rate; «Sin respuesta» in grey (absence, not alarm).
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Panel, ScreenState } from "@/components/page";
import { OUTCOMES_KEY } from "@/components/outcomes/outcome-chips";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import type { Outcome } from "@/lib/daily-queue";
import { quarterRange } from "@/lib/metrics";
import { countsView } from "@/lib/suggestion-outcomes";
import { loadOutcomeCounts } from "@/lib/suggestion-outcomes-data";

const DOT: Record<Outcome, string> = {
  meeting: "bg-state-ok",
  replied: "border-2 border-state-ok",
  objection: "bg-state-watch",
  no_reply: "bg-series-5",
};

export function OutcomeCountsPanel({ quarter }: { quarter: string }) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const q = useQuery({
    queryKey: [...OUTCOMES_KEY, "counts", orgId, quarter],
    enabled: !!orgId,
    queryFn: () => {
      const { start, end } = quarterRange(quarter);
      return loadOutcomeCounts(supabase, orgId!, start, end);
    },
  });
  const v = q.data ? countsView(q.data) : null;
  return (
    <Panel
      title={
        <>
          Resultado de las sugerencias aceptadas
          <span className="text-meta block font-normal">{quarter}</span>
        </>
      }
    >
      <ScreenState
        isPending={q.isPending}
        error={q.error ? new Error("No pudimos cargar los resultados.") : null}
        refetch={q.refetch}
      >
        {v && v.total === 0 && v.reopened === 0 ? (
          <p className="text-meta">
            Todavía no hay resultados marcados en {quarter}. Se marcan en Sugerencias, en «¿Cómo
            salió?».{" "}
            <Link
              to="/inbox"
              className="font-medium text-accent-text underline-offset-4 hover:underline"
            >
              Ir a Sugerencias
            </Link>
          </p>
        ) : v ? (
          <>
            <ul className="divide-y divide-hairline">
              {v.rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[r.id]}`} />
                  <span className="min-w-0 flex-1">{r.label}</span>
                  <span className="metric-s tabular-nums">{r.n}</span>
                </li>
              ))}
            </ul>
            <p className="text-meta mt-3">
              {v.total === 1 ? "1 resultado marcado" : `${v.total} resultados marcados`}
              {v.reopened > 0 &&
                ` · Además, ${v.reopened} de sugerencias que se reabrieron (no suman arriba)`}
            </p>
          </>
        ) : null}
      </ScreenState>
    </Panel>
  );
}
