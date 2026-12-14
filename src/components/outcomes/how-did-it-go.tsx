// specs/sugerencia-resultado (F-024, D8, D9, Maga P2–P3, Varo): «¿Cómo salió?», under the queue in Para mí. My
// approved suggestions (and the unassigned ones) of the last 30 days; unmarked first; 5 shown + «Ver todas (N)».
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScreenState } from "@/components/page";
import { OUTCOMES_KEY, OutcomeChips, useMarkOutcome } from "@/components/outcomes/outcome-chips";
import { useRecordNames } from "@/components/suggestions";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { canViewStrategy } from "@/lib/strategy-suggestions";
import { checkList, outcomeMeta } from "@/lib/suggestion-outcomes";
import { loadCheckList } from "@/lib/suggestion-outcomes-data";

const SHOWN = 5;

/** E1: three rows with the real geometry (two text bars + four 44 px pills); nothing to touch yet. */
function CheckSkeleton() {
  return (
    <div className="divide-y divide-hairline">
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          data-skeleton-row
          className="grid gap-3 px-5 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
        >
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex">
            {Array.from({ length: 4 }, (_, j) => (
              <Skeleton key={j} className="h-11 rounded-full md:w-28" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function HowDidItGo() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user?.id;
  const roles = me?.roles ?? [];
  const [all, setAll] = useState(false);
  const marks = useMarkOutcome();
  const q = useQuery({
    queryKey: [...OUTCOMES_KEY, "check", orgId, userId],
    enabled: !!orgId && !!userId,
    queryFn: () => loadCheckList(supabase, orgId!, userId!),
  });
  const items = q.data
    ? checkList(
        q.data.suggestions.filter((s) => canViewStrategy(s, roles)),
        q.data.outcomes,
        { userId: userId! },
      )
    : [];
  const where = useRecordNames(items.map((i) => i.row));

  // E2: with nothing approved in the window the block is not there. While loading or failing it is (E1, E3).
  if (q.data && !items.length) return null;
  if (!orgId || !userId) return null;
  const unmarked = items.filter((i) => !marks.valueOf(i.id, i.outcome)).length;
  const shown = all ? items : items.slice(0, SHOWN);
  const nameOf = (id: string) => q.data?.names[id] ?? "alguien del equipo";

  return (
    <section
      aria-labelledby="how-did-it-go"
      className="mt-8 rounded-2xl border bg-card shadow-soft md:mt-12"
    >
      <header className="px-5 pt-5 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="how-did-it-go" className="head">
            ¿Cómo salió?
          </h2>
          {unmarked > 0 && <Badge className="tabular-nums">{unmarked} sin marcar</Badge>}
        </div>
        <p className="text-meta mt-1">Lo que aprobaste en los últimos 30 días</p>
      </header>
      <div className="px-5 pb-2">
        <ScreenState
          isPending={q.isPending}
          error={q.error ? new Error("No pudimos cargar tus resultados.") : null}
          refetch={q.refetch}
          pending={<CheckSkeleton />}
        >
          <ul className="-mx-5 divide-y divide-hairline border-t border-hairline">
            {shown.map((i) => {
              const value = marks.valueOf(i.id, i.outcome);
              return (
                <li
                  key={i.id}
                  className="grid gap-3 px-5 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                >
                  <div className="min-w-0">
                    <p
                      title={i.title}
                      className="line-clamp-2 break-words font-medium md:line-clamp-1"
                    >
                      {i.title}
                    </p>
                    <p className="text-meta mt-0.5 break-words">
                      {outcomeMeta({ ...i, where: where(i.row) }, { userId, nameOf })}
                    </p>
                  </div>
                  <OutcomeChips
                    value={value}
                    label={`Resultado de: ${i.title}`}
                    onChange={(next) => marks.mark(i.id, next, i.outcome)}
                  />
                </li>
              );
            })}
          </ul>
          {items.length > SHOWN && (
            <div className="-mx-5 border-t border-hairline px-3 py-2">
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={all}
                onClick={() => setAll((v) => !v)}
              >
                {all ? "Ver menos" : `Ver todas (${items.length})`}
              </Button>
            </div>
          )}
        </ScreenState>
      </div>
    </section>
  );
}
