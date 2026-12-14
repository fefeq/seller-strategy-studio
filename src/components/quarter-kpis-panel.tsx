import type { ReactNode } from "react";
import { MissingData } from "@/components/missing-data";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency, useMe } from "@/hooks/use-me";
import { quartersUpTo } from "@/lib/cac";
import { quarterKpis, type KpiSide, type QuarterKpis } from "@/lib/quarter-kpis";
import { Deviation } from "@/components/budget-quarters";
import { ScreenState } from "@/components/page";
import type { SegLike } from "@/lib/segment-coverage";
import { FigureNote, FigureValue, PlanValue } from "@/components/metrics/figure";
import { planIsMark } from "@/components/metrics/mark-text";
import { ScrollFade } from "@/components/scroll-fade";
import { DataMark } from "@/components/metrics/data-mark";
import { noData, real } from "@/lib/unit-economics";

const fmt1 = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 1 });
const pct = (n: number) => `${fmt1(n)}%`;
type Fig = { value: number | null; state: string; reason: string | null };

type Line = {
  label: string;
  value: (s: KpiSide) => number | null;
  show: (n: number) => string;
  /** Why the real value is missing (NK-0106): «Sin dato · motivo». Lines with a Figure carry their own. */
  missing?: string;
  lowerIsBetter?: boolean;
  points?: boolean;
  hint?: (k: QuarterKpis) => ReactNode;
  /** CAC, payback and margin are Figures (SDD-20261109 CA-6, CA-13): «Sin dato · motivo», never a bare dash. */
  figure?: (k: QuarterKpis) => { real: Fig; plan: Fig };
  /** How the value of the figure reads. */
  fmt?: (n: number) => string;
};

/** A company margin as a Figure: without revenue and cost to serve, «Sin dato · falta margen». */
const marginFig = (n: number | null): Fig => (n == null ? noData("falta margen") : real(n));

/** «CAC real» lives in Métricas › CAC y presupuesto (CA-11). */
function CacRealLink() {
  return (
    <Link to="/metrics" search={{ seccion: "economia" }} className="underline">
      CAC real
    </Link>
  );
}

/** Company KPIs for the selected quarter and the three before it: real vs plan, deviations in green/red. */
export function QuarterKpisPanel({ quarter }: { quarter: string }) {
  const { money } = useCurrency();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const quarters = useMemo(() => quartersUpTo(quarter, 4), [quarter]);
  const years = [...new Set(quarters.map((q) => Number(q.slice(0, 4))))];

  const { data, isPending, error, refetch } = useQuery({
    // "segment-coverage" is refreshed live when deals change (useLivePipeline) and when budgets/costs are saved.
    queryKey: ["segment-coverage", orgId, "quarter-kpis", quarter],
    enabled: !!orgId,
    queryFn: async () => {
      const [s, d, b, c] = await Promise.all([
        supabase
          .from("segments")
          .select(
            "id,name,acv_min,acv_max,win_rate_target,cac_target,gross_margin_pct,payback_months",
          )
          .order("acv_min"),
        supabase
          .from("deals")
          // gross_margin: the one margin chain reads the won deals with lines (SDD-20261109 §10).
          .select(
            "segment_id,amount,stage,close_date,closed_at,updated_at,created_at,gross_margin",
          ),
        supabase
          .from("segment_budget_quarters")
          .select("*")
          .in(
            "period",
            years.flatMap((y) => [1, 2, 3, 4].map((n) => `${y}-Q${n}`)),
          ),
        supabase
          .from("cac_costs")
          .select("segment_id,channel,amount,period")
          .in("period", quarters),
      ]);
      const failed = s.error ?? d.error ?? b.error ?? c.error;
      if (failed) throw failed;
      return {
        segments: (s.data ?? []) as SegLike[],
        deals: d.data ?? [],
        budgets: b.data ?? [],
        costs: c.data ?? [],
      };
    },
  });
  const kpis = useMemo(
    () => (data ? quarterKpis(data.segments, data.deals, data.budgets, data.costs, quarters) : []),
    [data, quarters],
  );
  const current = kpis[kpis.length - 1];

  const months = (n: number) => `${fmt1(n)} m`;
  const lines: Line[] = [
    {
      label: "Ingresos",
      value: (s) => s.revenue,
      show: money,
      missing: "sin ingresos del trimestre",
      hint: (k) => (k.actual.wonAmount ? `${money(k.actual.wonAmount)} ganado en deals` : null),
    },
    {
      label: "Coste de servir",
      value: (s) => s.costToServe,
      show: money,
      missing: "sin coste de servir apuntado",
      lowerIsBetter: true,
    },
    {
      label: "Margen bruto",
      value: (s) => s.margin,
      show: () => "",
      points: true,
      figure: (k) => ({ real: marginFig(k.actual.margin), plan: marginFig(k.plan.margin) }),
      fmt: pct,
    },
    {
      label: "Gasto de captación",
      value: (s) => s.acquisition,
      show: money,
      missing: "sin gasto de captación apuntado",
      lowerIsBetter: true,
    },
    {
      label: "Clientes nuevos",
      value: (s) => s.newCustomers,
      show: String,
      missing: "sin deals ganados en el trimestre",
      // SDD-20261109 D11: the won deals without segment count in the company CAC; say how many.
      hint: (k) =>
        k.unsegmentedWon
          ? `${k.unsegmentedWon} ganados sin segmento cuentan en el CAC de empresa`
          : null,
    },
    {
      label: "CAC",
      value: (s) => s.cac,
      show: () => "",
      lowerIsBetter: true,
      figure: (k) => ({ real: k.figures.cac, plan: k.figures.planCac }),
      fmt: money,
    },
    {
      label: "Payback",
      value: (s) => s.payback,
      show: () => "",
      lowerIsBetter: true,
      // No planned customers at all: nobody typed a plan, so the plan side reads «sin plan».
      figure: (k) => ({
        real: k.figures.payback,
        plan: k.plan.newCustomers == null ? noData("sin plan") : k.figures.planPayback,
      }),
      fmt: months,
      hint: (k) => <FigureNote f={k.figures.payback} />,
    },
  ];

  if (data && data.segments.length === 0) {
    return (
      <section className="rounded-2xl border bg-card p-5 shadow-soft">
        <h3 className="text-2xl">KPIs trimestrales</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Crea tus segmentos en{" "}
          <Link to="/strategy" className="underline">
            Estrategia GTM
          </Link>{" "}
          para ver ingresos, coste de servir, CAC y payback por trimestre.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h3 className="text-2xl">KPIs trimestrales</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Toda la empresa, real frente a presupuesto. Ingresos y coste de servir salen de lo
            apuntado en{" "}
            <Link to="/strategy" search={{ tab: "budget" }} className="underline">
              Estrategia GTM → Presupuesto vs real
            </Link>
            ; el CAC, de todos los costes de «<CacRealLink />» entre todos los deals ganados del
            trimestre, tengan o no segmento; el payback es la media de los segmentos ponderada por
            clientes. Verde = mejor que el plan; rojo = peor.
          </p>
        </div>
        {current && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-right text-sm">
            <Headline
              label={`CAC ${quarter}`}
              value={<FigureValue f={current.figures.cac} show={money} />}
            />
            <Headline
              label={`Payback ${quarter}`}
              value={<FigureValue f={current.figures.payback} show={months} />}
              mark={
                <>
                  <FigureNote f={current.figures.payback} />
                  <MissingData f={current.figures.payback} />
                </>
              }
            />
          </div>
        )}
      </div>

      <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="table">
        <ScrollFade>
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="sticky left-0 z-10 bg-background py-2.5 pr-4 font-normal [[data-start=true]_&]:[box-shadow:6px_0_6px_-6px_var(--hairline-firm)]">
                  KPI
                </th>
                {quarters.map((q) => (
                  <th
                    key={q}
                    data-current={q === quarter ? "" : undefined}
                    className={`min-w-44 px-3 py-2.5 text-right font-normal ${q === quarter ? "text-foreground" : ""}`}
                  >
                    {q}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.label} className="border-b align-top last:border-0">
                  <td className="sticky left-0 z-10 bg-background py-3 pr-4 font-medium [[data-start=true]_&]:[box-shadow:6px_0_6px_-6px_var(--hairline-firm)]">
                    {l.label}
                  </td>
                  {kpis.map((k) => {
                    const fig = l.figure?.(k);
                    const real = l.value(k.actual),
                      plan = l.value(k.plan);
                    const hint = l.hint?.(k);
                    return (
                      <td
                        key={k.quarter}
                        className={`min-w-44 px-3 py-3 text-right ${k.quarter === quarter ? "bg-muted/40" : ""}`}
                      >
                        <p className="font-mono">
                          {fig && l.fmt ? (
                            <FigureValue f={fig.real} show={l.fmt} />
                          ) : real != null ? (
                            l.show(real)
                          ) : (
                            <DataMark state="sin_dato" reason={l.missing ?? "falta el dato"} />
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {fig && l.fmt ? (
                            <>
                              <span className={planIsMark(fig.plan) ? "block" : undefined}>
                                plan
                              </span>{" "}
                              <PlanValue f={fig.plan} show={l.fmt} markClassName="block" />
                              {fig.real.value != null && fig.plan.value != null && (
                                <>
                                  {" "}
                                  ·{" "}
                                  <Deviation
                                    real={real}
                                    plan={plan}
                                    lowerIsBetter={l.lowerIsBetter}
                                    points={l.points}
                                  />
                                </>
                              )}
                            </>
                          ) : plan != null ? (
                            <>
                              plan {l.show(plan)} ·{" "}
                              <Deviation
                                real={real}
                                plan={plan}
                                lowerIsBetter={l.lowerIsBetter}
                                points={l.points}
                              />
                            </>
                          ) : (
                            "sin plan"
                          )}
                        </p>
                        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollFade>

        {current && current.actual.cac == null && (
          <p className="mt-3 text-xs text-muted-foreground">
            Para tener CAC y payback reales en {quarter} hacen falta costes en «<CacRealLink />» y
            deals ganados en ese trimestre.
          </p>
        )}
      </ScreenState>
    </section>
  );
}

function Headline({ label, value, mark }: { label: string; value: ReactNode; mark?: ReactNode }) {
  return (
    <div>
      <p className="font-display text-2xl">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {mark && <p className="text-xs text-muted-foreground">{mark}</p>}
    </div>
  );
}
