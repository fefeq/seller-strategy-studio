// specs/tanda-flujos CA6 (P-048): under «Hoy», one quiet line when the monthly EUR limit has paused the automatic work
// that costs money. It reads the same status as Conexiones; while loading, failed or not paused it shows nothing.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMe } from "@/hooks/use-me";
import { ASK_OWNER_LIMIT } from "@/lib/budget-copy";
import { orchestratorStatus } from "@/lib/orchestrator.functions";

export function BudgetPauseLine() {
  const { data: me } = useMe();
  const read = useServerFn(orchestratorStatus);
  const { data } = useQuery({
    queryKey: ["orchestrator-status"],
    enabled: !!me?.currentOrg?.org_id,
    queryFn: () => read(),
    staleTime: 60_000,
    retry: false,
  });
  if (!data?.paused) return null;
  const owner = !!me?.roles.includes("owner");
  return (
    <p className="mt-2 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper-edge px-3 py-3 text-sm text-ink-mid">
      <span>Lo automático con coste está en pausa por el límite mensual.</span>
      {owner ? (
        <Link
          to="/integrations"
          hash="limite-eur"
          className="font-medium text-accent-text underline-offset-4 hover:underline"
        >
          Subir el límite
        </Link>
      ) : (
        <span>{ASK_OWNER_LIMIT}</span>
      )}
    </p>
  );
}
