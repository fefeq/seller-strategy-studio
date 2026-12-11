import { type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScreenState } from "@/components/page";
import { IcpCompaniesButton } from "@/components/orchestrator/icp-companies";
import { useCurrency, useMe } from "@/hooks/use-me";
import { useSetup } from "@/hooks/use-setup";
import {
  firstNumber,
  firstNumberHeadline,
  quarterLabel,
  type FirstNumber,
} from "@/lib/first-number";
import { quarterOf } from "@/lib/metrics";
import type { Diagnosis } from "@/lib/gtm-diagnosis";

const NOKKO = [
  "Buscar empresas que encajan con tu ICP cada semana (Descubiertos)",
  "Investigar cada cuenta nueva y completar sus datos",
  "Preparar tus reuniones el día anterior",
  "Avisarte de cuentas que se enfrían y deals en riesgo",
];

/** The account written top to bottom: the quota, then one row per segment, «÷ win rate = pipeline» (P16). */
export function PipelineMath({
  result,
  quota,
  quarter,
  money,
}: {
  result: FirstNumber;
  quota: number | null;
  quarter: string;
  money: (n: number) => string;
}) {
  const percent = (n: number) => `${n.toLocaleString("es-ES")} %`;
  return (
    <Card className="max-w-[720px]">
      <div className="p-5 md:px-6">
        <p className="eyebrow">Cuota del trimestre · {quarterLabel(quarter)}</p>
        {quota != null ? (
          <>
            <p className="metric mt-1">{money(quota)}</p>
            <p className="mt-1 text-xs text-ink-mid">Tu cuota guardada de este trimestre.</p>
          </>
        ) : (
          <p className="mt-2 rounded-md border border-dashed border-ink-faint p-3 text-sm text-ink-mid">
            sin dato · falta tu cuota del trimestre
          </p>
        )}
      </div>
      {!result.lines.length && (
        <p className="border-t border-hairline p-5 text-sm text-ink-mid md:px-6">
          Win rate: sin dato · falta un segmento con su win rate.
        </p>
      )}
      <ul>
        {result.lines.map((l) => (
          <li
            key={l.name}
            className="grid grid-cols-[24px_minmax(0,1fr)] items-baseline gap-x-2 border-t border-hairline p-4 md:grid-cols-[24px_minmax(0,1fr)_24px_200px] md:px-6"
            aria-label={`${l.name}: ${quota != null ? money(quota) : "cuota sin dato"} dividido por ${l.winRate != null ? percent(l.winRate) : "win rate sin dato"} igual a ${l.pipeline != null ? money(l.pipeline) : "sin dato"}`}
          >
            <span aria-hidden className="text-ink-faint">
              ÷
            </span>
            <span className="min-w-0">
              <span className="block font-display text-xl tabular-nums">
                {l.winRate != null ? percent(l.winRate) : "sin dato"}
              </span>
              <span className="text-xs text-ink-mid [overflow-wrap:anywhere]">{l.name}</span>
            </span>
            <span aria-hidden className="text-ink-faint max-md:mt-1">
              =
            </span>
            <span className="md:text-right">
              {l.pipeline != null ? (
                <span className="metric">{money(l.pipeline)}</span>
              ) : (
                <span className="text-sm text-ink-mid">
                  sin dato{l.winRate == null ? " · falta su win rate" : ""}
                </span>
              )}
              {l.extreme && (
                <span className="block text-xs text-ink-mid">
                  {l.extreme === "max" ? "el más alto" : "el más bajo"}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {result.lines.length > 1 && (
        <p className="border-t border-hairline p-4 text-xs text-ink-mid md:px-6">
          Cada fila supone que todo el pipeline vendría de ese segmento. No promedio ni reparto.
        </p>
      )}
    </Card>
  );
}

/**
 * «El pipeline que necesitas» (specs/onboarding-v2 CA7, D10): read from the database, never from the proposal, and
 * nothing is written here. It keeps the id «roadmap» (S6).
 */
export function PipelineStep({
  diagnosis,
  frame = (_title, children) => children,
}: {
  diagnosis: Diagnosis | null;
  frame?: (title: string, children: ReactNode) => ReactNode;
}) {
  const { data: me } = useMe();
  const { money, currency } = useCurrency();
  const { data: st } = useSetup();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const quarter = quarterOf(new Date());
  const q = useQuery({
    queryKey: ["first-number", orgId, userId, quarter],
    enabled: !!userId,
    // Coming back from «Completar» must show the new figure, not the cached one.
    refetchOnMount: "always",
    queryFn: async () => {
      const [quotas, segments] = await Promise.all([
        supabase.from("quotas").select("amount").eq("user_id", userId!).eq("period", quarter),
        supabase.from("segments").select("name,win_rate_target,priority").order("name"),
      ]);
      for (const r of [quotas, segments]) if (r.error) throw new Error(r.error.message);
      return {
        quota: (quotas.data ?? []).map((x) => Number(x.amount)).find((n) => n > 0) ?? null,
        segments: [...(segments.data ?? [])].sort(
          (a, b) => (a.priority ?? 999) - (b.priority ?? 999),
        ),
      };
    },
  });

  if (!q.data)
    return frame(
      "El pipeline que necesitas",
      q.error ? (
        <ScreenState isPending={false} error={q.error} refetch={() => void q.refetch()}>
          {null}
        </ScreenState>
      ) : (
        <div role="status" aria-busy="true" className="max-w-[720px] space-y-3">
          <span className="sr-only">Calculando tu pipeline…</span>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ),
    );

  const result = firstNumber({
    quota: q.data.quota,
    segments: q.data.segments.map((s) => ({
      name: s.name,
      winRate: s.win_rate_target == null ? null : Number(s.win_rate_target),
    })),
    currency,
  });
  const ok = result.status === "ok";
  const fix = result.missing.includes("quota")
    ? "Completar tu cuota"
    : result.missing.includes("segments")
      ? "Completar tus segmentos"
      : "Completar tu win rate";
  const mine: [string, string, string][] = [
    ["Completar lo que falta de la estrategia", "/setup", `${st?.status.pct ?? 0} % hecho`],
    ["Importar leads o cuentas", "/leads/entrada", ""],
    ["Conectar herramientas", "/integrations", ""],
    ["Conectar asistentes de IA y Telegram", "/connect", ""],
    ["Invitar al equipo", "/team", ""],
  ];
  return frame(
    firstNumberHeadline(result, (n) => money(n)),
    <div className="space-y-6">
      <PipelineMath
        result={result}
        quota={q.data.quota}
        quarter={quarter}
        money={(n) => money(n)}
      />
      <div className="flex max-w-[720px] flex-col-reverse gap-2 bg-background py-2 max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] md:flex-row md:justify-end">
        {ok ? (
          <>
            {/* F-004: the search opens here; closing it leaves the person on this step. */}
            <IcpCompaniesButton label="Buscar empresas por ICP ahora" />
            <Button asChild>
              <Link to="/home">Ir a Inicio</Link>
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" asChild>
              <Link to="/home">Ir a Inicio</Link>
            </Button>
            <Button asChild>
              <Link to="/onboarding/completar">{fix}</Link>
            </Button>
          </>
        )}
      </div>
      {diagnosis && (
        <p className="text-sm text-ink-mid">
          Arquetipo {diagnosis.archetype}, {diagnosis.name}. Primero:{" "}
          {diagnosis.nextStep.toLowerCase()}.
        </p>
      )}
      <div className="grid gap-8 border-t border-hairline pt-4 md:grid-cols-2">
        <div>
          <p className="smallcaps">Nokko hará solo</p>
          <ul className="mt-3 space-y-2 text-sm">
            {NOKKO.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="smallcaps">Te toca a ti</p>
          <ul className="mt-3 space-y-2 text-sm">
            {mine.map(([l, to, note]) => (
              <li key={to} className="flex justify-between gap-3">
                <Link to={to} className="underline underline-offset-2">
                  {l}
                </Link>
                <span className="text-ink-faint">{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>,
  );
}
