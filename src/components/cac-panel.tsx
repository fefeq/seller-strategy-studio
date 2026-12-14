import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency, useMe } from "@/hooks/use-me";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScreenState } from "@/components/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { quarterRange } from "@/lib/metrics";
import { segmentCoverage, type DealLike } from "@/lib/segment-coverage";
import {
  CAC_CHANNELS,
  channelQuarterTable,
  costByChannel,
  previousQuarter,
  quartersUpTo,
} from "@/lib/cac";
import { useSegmentCoverageData } from "@/components/segment-coverage";
import { errorText } from "@/lib/errors";
import { DataMark } from "@/components/metrics/data-mark";
import { SHARED_NOT_SPLIT, inferredMark } from "@/components/metrics/mark-text";
import { figureTone } from "@/components/metrics/mark-text";
import { FigureNote, FigureValue } from "@/components/metrics/figure";
import { companyCac, fmtMonths } from "@/lib/unit-economics";
import { ExplanationFold } from "@/components/explanation-fold";

// Keeps the row label visible while the wide tables scroll sideways on a phone.
const STICKY_FIRST =
  "[&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-10 [&_tr>*:first-child]:bg-background";

/** Read-only channel × quarter view of the last 4 quarters: totals, shared part, deals won and average CAC. */
function QuarterView({
  quarter,
  deals,
  money,
}: {
  quarter: string;
  deals: DealLike[];
  money: (n: number) => string;
}) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const quarters = quartersUpTo(quarter, 4);
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["segment-coverage", orgId, "cac-quarters", quarter],
    enabled: !!orgId,
    queryFn: async () => {
      const { data: rows, error: failed } = await supabase
        .from("cac_costs")
        .select("segment_id,channel,amount,period")
        .in("period", quarters);
      if (failed) throw failed;
      return rows ?? [];
    },
  });
  // Drawn only once answered (ScreenState), so an empty list here is the real «no costs».
  const t = channelQuarterTable(data ?? [], quarters);
  const won = Object.fromEntries(
    quarters.map((q) => {
      const { start, end } = quarterRange(q);
      return [
        q,
        deals.filter((d) => {
          const at = new Date(d.closed_at ?? d.updated_at);
          return d.stage === "won" && at >= start && at < end;
        }).length,
      ];
    }),
  );
  const cell = (n: number) => (n ? money(n) : "—");
  if (!t.rows.length)
    return (
      <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="table">
        <p className="py-6 text-sm text-muted-foreground">
          Aún no hay costes en {quarters[0]}–{quarters[3]}. Introdúcelos en la pestaña «Por
          segmento» de cada trimestre.
        </p>
      </ScreenState>
    );
  return (
    <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="table">
      <div className="overflow-x-auto">
        <table className={`w-full min-w-[560px] text-sm ${STICKY_FIRST}`}>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3 font-normal">Canal</th>
              {quarters.map((q) => (
                <th
                  key={q}
                  className={`px-2 py-2 text-right font-normal ${q === quarter ? "text-foreground" : ""}`}
                >
                  {q}
                </th>
              ))}
              <th className="px-2 py-2 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.channel} className="border-b border-dashed">
                <td className="py-1.5 pr-3">{r.channel}</td>
                {quarters.map((q) => (
                  <td key={q} className="px-2 py-1.5 text-right font-mono text-xs">
                    {cell(r.byQuarter[q])}
                  </td>
                ))}
                <td className="px-2 py-1.5 text-right font-mono text-xs">{money(r.total)}</td>
              </tr>
            ))}
            <tr className="border-b font-medium">
              <td className="py-2 pr-3">Total</td>
              {quarters.map((q) => (
                <td key={q} className="px-2 py-2 text-right font-mono text-xs">
                  {money(t.total[q])}
                </td>
              ))}
              <td className="px-2 py-2 text-right font-mono text-xs">
                {money(quarters.reduce((s, q) => s + t.total[q], 0))}
              </td>
            </tr>
            <tr className="text-muted-foreground">
              <td className="py-1.5 pr-3">de ello, compartido</td>
              {quarters.map((q) => (
                <td key={q} className="px-2 py-1.5 text-right font-mono text-xs">
                  {cell(t.shared[q])}
                </td>
              ))}
              <td className="px-2 py-1.5 text-right font-mono text-xs">
                {cell(quarters.reduce((s, q) => s + t.shared[q], 0))}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 pr-3">Deals ganados</td>
              {quarters.map((q) => (
                <td key={q} className="px-2 py-1.5 text-right font-mono text-xs">
                  {won[q]}
                </td>
              ))}
              <td className="px-2 py-1.5 text-right font-mono text-xs">
                {quarters.reduce((s, q) => s + won[q], 0)}
              </td>
            </tr>
            <tr className="font-medium">
              <td className="py-1.5 pr-3">CAC medio</td>
              {quarters.map((q) => (
                <td key={q} className="px-2 py-1.5 text-right font-mono text-xs">
                  <FigureValue
                    f={companyCac({ cost: t.total[q], won: won[q], period: q })}
                    show={money}
                  />
                </td>
              ))}
              <td className="px-2 py-1.5 text-right font-mono text-xs">
                <FigureValue
                  f={companyCac({
                    cost: quarters.reduce((s, q) => s + t.total[q], 0),
                    won: quarters.reduce((s, q) => s + won[q], 0),
                    period: `${quarters[0]}–${quarters[3]}`,
                  })}
                  show={money}
                />
              </td>
            </tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          La calculadora de Estrategia GTM usa los 4 últimos trimestres para su CAC y payback
          reales; la cobertura usa el trimestre seleccionado.
        </p>
      </div>
    </ScreenState>
  );
}

const SHARED = "shared";

/** Acquisition costs per channel × segment for a quarter → real CAC and payback per segment. */
export function CacPanel({ quarter }: { quarter: string }) {
  const { money } = useCurrency();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const canEdit = !!me?.roles.some(
    (r) => r === "owner" || r === "sales_leader" || r === "marketing",
  );
  const qc = useQueryClient();
  const { data, isPending, error, refetch } = useSegmentCoverageData(quarter);
  const [extra, setExtra] = useState<string[]>([]);
  const [newChannel, setNewChannel] = useState("");
  const [copying, setCopying] = useState(false);

  const rows = useMemo(
    () =>
      data
        ? segmentCoverage(
            data.segments,
            data.deals,
            data.targets,
            quarterRange(quarter),
            data.costs,
            // SDD-20261109 CA-3: the budget rows feed the one margin chain (segmentMargin), as on every screen.
            data.budgetRows,
          )
        : [],
    [data, quarter],
  );
  const costs = useMemo(() => data?.costs ?? [], [data]);
  const channels = useMemo(
    () => [...new Set([...CAC_CHANNELS, ...costs.map((c) => c.channel), ...extra])],
    [costs, extra],
  );
  const cell = (channel: string, seg: string) =>
    costs.find((c) => c.channel === channel && (c.segment_id ?? SHARED) === seg);
  const columns = [
    ...(data?.segments ?? []).map((s) => ({ id: s.id, name: s.name })),
    { id: SHARED, name: "Compartido" },
  ];
  const colTotal = (seg: string) =>
    costs.filter((c) => (c.segment_id ?? SHARED) === seg).reduce((s, c) => s + Number(c.amount), 0);
  const totalCost = costs.reduce((s, c) => s + Number(c.amount), 0);
  // Company CAC (SDD-20261109 D11): every cost of the quarter over every deal won in it, with or without segment.
  const totalCustomers = useMemo(() => {
    const { start, end } = quarterRange(quarter);
    return (data?.deals ?? []).filter((d) => {
      const at = new Date(d.closed_at ?? d.updated_at);
      return d.stage === "won" && at >= start && at < end;
    }).length;
  }, [data, quarter]);
  const companyFigure = companyCac({ cost: totalCost, won: totalCustomers, period: quarter });
  const byChannel = costByChannel(costs);

  async function save(channel: string, seg: string, value: string) {
    const amount = value === "" ? 0 : Number(value);
    if (!Number.isFinite(amount) || amount < 0) return toast.error("Introduce un importe válido.");
    const current = cell(channel, seg);
    if (Number(current?.amount ?? 0) === amount) return;
    const { error } = await supabase.from("cac_costs").upsert(
      {
        org_id: orgId!,
        segment_id: seg === SHARED ? null : seg,
        channel,
        period: quarter,
        amount,
      },
      { onConflict: "org_id,segment_id,channel,period" },
    );
    if (error) return toast.error(errorText(error));
    qc.invalidateQueries({ queryKey: ["segment-coverage"] });
  }

  async function copyPrevious() {
    const prev = previousQuarter(quarter);
    setCopying(true);
    const { data: old, error } = await supabase
      .from("cac_costs")
      .select("segment_id,channel,amount")
      .eq("period", prev);
    if (error || !old?.length) {
      setCopying(false);
      return toast.error(error ? errorText(error) : `No hay costes en ${prev}`);
    }
    const { error: e2 } = await supabase.from("cac_costs").upsert(
      old.map((o) => ({
        org_id: orgId!,
        segment_id: o.segment_id,
        channel: o.channel,
        period: quarter,
        amount: o.amount,
      })),
      { onConflict: "org_id,segment_id,channel,period" },
    );
    setCopying(false);
    if (e2) return toast.error(errorText(e2));
    toast.success(`Costes de ${prev} copiados. Ajústalos a este trimestre.`);
    qc.invalidateQueries({ queryKey: ["segment-coverage"] });
  }

  function addChannel() {
    const name = newChannel.trim().slice(0, 60);
    if (!name || channels.includes(name)) return;
    setExtra((x) => [...x, name]);
    setNewChannel("");
  }

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h3 className="text-2xl">CAC real · {quarter}</h3>
          <ExplanationFold kind="calculo" className="mt-1">
            <p className="text-xs text-muted-foreground">
              Introduce lo que gastaste para captar clientes, por canal y segmento. CAC = coste /
              deals ganados en el trimestre. Los costes «Compartido» se reparten entre segmentos
              según los clientes ganados. El payback de la cobertura usa este CAC.
            </p>
          </ExplanationFold>
        </div>
        {/* No totals until the costs answer (never a 0 that looks like data). */}
        {data && (
          <div className="flex flex-wrap items-center justify-end gap-4 text-right text-sm">
            <div>
              <p className="font-mono">{money(totalCost)}</p>
              <p className="text-xs text-muted-foreground">coste total</p>
            </div>
            <div>
              <p className="font-mono">
                <FigureValue f={companyFigure} show={money} />
              </p>
              <p className="text-xs text-muted-foreground">CAC medio · {totalCustomers} clientes</p>
            </div>
            {canEdit && totalCost === 0 && (
              <Button variant="outline" size="sm" onClick={copyPrevious} disabled={copying}>
                Copiar de {previousQuarter(quarter)}
              </Button>
            )}
          </div>
        )}
      </div>

      <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="table">
        <Tabs defaultValue="segments">
          <TabsList className="mb-3">
            <TabsTrigger value="segments">Por segmento · {quarter}</TabsTrigger>
            <TabsTrigger value="quarters">Por trimestre</TabsTrigger>
          </TabsList>
          <TabsContent value="segments">
            <div className="overflow-x-auto">
              <table className={`w-full min-w-[640px] text-sm ${STICKY_FIRST}`}>
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-normal">Canal</th>
                    {columns.map((c) => (
                      <th key={c.id} className="px-2 py-2 text-right font-normal">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {channels.map((ch) => (
                    <tr key={ch} className="border-b border-dashed">
                      <td className="py-1.5 pr-3">{ch}</td>
                      {columns.map((col) => {
                        const v = cell(ch, col.id);
                        return (
                          <td key={col.id} className="px-2 py-1 text-right">
                            {canEdit ? (
                              <Input
                                type="number"
                                min={0}
                                aria-label={`${ch} · ${col.name}`}
                                className="ml-auto h-10 w-28 text-right md:h-8"
                                key={`${ch}-${col.id}-${quarter}-${v?.amount ?? ""}`}
                                defaultValue={v && Number(v.amount) ? Number(v.amount) : ""}
                                placeholder="0"
                                onBlur={(e) => save(ch, col.id, e.target.value)}
                              />
                            ) : (
                              <span className="font-mono text-xs">
                                {v && Number(v.amount) ? money(Number(v.amount)) : "—"}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="border-b font-medium">
                    <td className="py-2 pr-3">Total directo</td>
                    {columns.map((c) => (
                      <td key={c.id} className="px-2 py-2 text-right font-mono text-xs">
                        {money(colTotal(c.id))}
                      </td>
                    ))}
                  </tr>
                  <SummaryRow
                    label="+ Compartido asignado"
                    cells={rows.map((r) => (
                      <>
                        {money(r.cac.shared)}
                        {r.sharedSplit === "sin_reparto" && <Mark {...SHARED_NOT_SPLIT} />}
                      </>
                    ))}
                  />
                  <SummaryRow
                    label="Coste total"
                    cells={rows.map((r) => (
                      <>
                        {money(r.cac.cost)}
                        {r.sharedSplit === "sin_reparto" && <Mark {...SHARED_NOT_SPLIT} />}
                      </>
                    ))}
                    strong
                  />
                  <SummaryRow
                    label="Deals ganados"
                    cells={rows.map((r) => (
                      <>
                        {String(r.cac.customers)}
                        {r.inferredWon > 0 && (
                          <Mark {...inferredMark(r.inferredWon, r.wonInQuarter)} />
                        )}
                      </>
                    ))}
                  />
                  <SummaryRow
                    label="CAC real"
                    cells={rows.map((r) => (
                      <FigureValue key={r.segment.id} f={r.figures.cac} show={money} />
                    ))}
                    strong
                  />
                  <SummaryRow
                    label="CAC objetivo"
                    cells={rows.map((r) => (r.cac.target != null ? money(r.cac.target) : "—"))}
                    muted
                  />
                  <SummaryRow
                    label="Payback real"
                    cells={rows.map((r) => (
                      <>
                        <FigureValue
                          f={r.figures.payback}
                          show={(n) =>
                            `${fmtMonths(n)} m${r.payback.target != null ? ` / ${r.payback.target}` : ""}`
                          }
                        />
                        <FigureNote
                          f={r.figures.payback}
                          className="block font-sans text-xs font-normal text-muted-foreground"
                        />
                      </>
                    ))}
                    tones={rows.map((r) => figureTone(r.figures.payback, r.payback.ok))}
                    strong
                  />
                </tbody>
              </table>
            </div>
          </TabsContent>
          <TabsContent value="quarters">
            <QuarterView quarter={quarter} deals={data?.deals ?? []} money={money} />
          </TabsContent>
        </Tabs>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          {canEdit ? (
            <form
              className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
              onSubmit={(e) => {
                e.preventDefault();
                addChannel();
              }}
            >
              <Input
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value)}
                placeholder="Otro canal (p. ej. LinkedIn Ads)"
                className="h-10 w-full sm:w-56 md:h-8"
              />
              <Button type="submit" size="sm" variant="ghost" disabled={!newChannel.trim()}>
                Añadir canal
              </Button>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground">
              Solo Owner, Sales Leader y Marketing pueden introducir costes.
            </p>
          )}
          {byChannel.length > 0 && (
            <div className="w-full max-w-sm space-y-1.5">
              <p className="text-xs text-muted-foreground">Peso de cada canal</p>
              {byChannel.slice(0, 5).map((c) => (
                <div key={c.channel} className="text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{c.channel}</span>
                    <span className="shrink-0 font-mono">
                      {money(c.amount)} · {Math.round(c.share * 100)}%
                    </span>
                  </div>
                  <div className="mt-0.5 h-1.5 rounded bg-muted">
                    <div
                      className="h-full rounded bg-primary"
                      style={{ width: `${Math.round(c.share * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScreenState>
    </section>
  );
}

/** A data mark under a table figure, in the muted small type of the table hints. */
function Mark(p: React.ComponentProps<typeof DataMark>) {
  return <DataMark {...p} className="block font-sans text-xs font-normal text-muted-foreground" />;
}

function SummaryRow({
  label,
  cells,
  strong,
  muted,
  tones,
}: {
  label: string;
  cells: ReactNode[];
  strong?: boolean;
  muted?: boolean;
  tones?: string[];
}) {
  return (
    <tr className={muted ? "text-muted-foreground" : strong ? "font-medium" : ""}>
      <td className="py-1.5 pr-3">{label}</td>
      {cells.map((c, i) => (
        <td key={i} className={`px-2 py-1.5 text-right font-mono text-xs ${tones?.[i] ?? ""}`}>
          {c}
        </td>
      ))}
      <td className="px-2 py-1.5" />
    </tr>
  );
}
