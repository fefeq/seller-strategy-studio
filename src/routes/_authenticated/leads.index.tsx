import { SelectBox, SelectionBar, useSelection } from "@/components/bulk-select";
import { NativeSelect } from "@/components/native-select";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LeadQuickActions } from "@/components/quick-actions";
import { CompanyLogo } from "@/components/company-logo";
import { useLeadTouched } from "@/components/background";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { IconText } from "@/components/icon-text";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { useLeads, type Lead } from "@/hooks/use-leads";
import { Page, Empty, Kpi, Panel, ScreenState } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { canManageSources } from "@/lib/intake-pause";
import { PauseNotice } from "@/components/leads/pause-notice";
import { usePausedSources } from "@/hooks/use-paused-sources";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { LeadsPending } from "@/components/leads/leads-pending";
import { LeadDetail } from "@/components/leads/lead-detail";
import { UPLOAD_LEADS_ANCHOR, UploadLeadsButton } from "@/components/leads/upload-leads";
import { AutoEnrichItem, NewLead, SlaSettings } from "@/components/leads/lead-dialogs";
import {
  DISQUALIFIED,
  LEAD_STAGES,
  delayText,
  leadCohort,
  leadDelay,
  leadFunnel,
  leadStageLabel,
  type LeadDelay,
} from "@/lib/lead-funnel";
import { funnelBySource } from "@/lib/lead-source";
import { quarterOf, quarterRange } from "@/lib/metrics";
import { errorText } from "@/lib/errors";
import { leadsHeadline } from "@/lib/headlines";
import { byScore, scoreLead, type Score } from "@/lib/scoring";
import { ScoreBadge } from "@/components/score";
import {
  QualSettingsDialog,
  QualTag,
  QualifyPending,
  leadQualView,
  useQualifyPending,
} from "@/components/leads/lead-qualification";
import { pct } from "@/lib/money";
import { prepareLeads } from "@/hooks/screen-queries";
import { BoardDnd, DragCard, DropColumn } from "@/components/board-dnd";
import { MOVE_COPY, UNDO_MS, canMoveLead, isReversibleMove, undoLead } from "@/lib/board-move";
import { confirmLeadStage, NO_DEAL_TEXT } from "@/components/leads/confirm-opportunity";

export const Route = createFileRoute("/_authenticated/leads/")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { lead?: string; late?: true; orden?: "fecha"; vista?: "lista" } => ({
    lead: typeof s.lead === "string" ? s.lead : undefined,
    late: s.late === true || s.late === "true" ? true : undefined,
    orden: s.orden === "fecha" ? "fecha" : undefined,
    vista: s.vista === "lista" ? "lista" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Leads — Nokko" },
      {
        name: "description",
        content:
          "Pipeline de leads por etapas (Nuevo, Contactado, MQL, SQL, Oportunidad) con retrasos y conversión.",
      },
      { property: "og:title", content: "Leads — Nokko" },
      {
        property: "og:description",
        content:
          "Pipeline de leads por etapas con retrasos y conversión hasta oportunidad y venta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => prepareLeads(context.queryClient),
  // The loader waits for the data: show the loading state at once instead of a blank page (NK-0093).
  pendingComponent: LeadsPending,
  pendingMs: 0,
  component: LeadsPage,
});

const COLUMNS = [...LEAD_STAGES, DISQUALIFIED];

function LeadsPage() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const roles = me?.roles ?? [];
  const canSettings = roles.some((r) => r === "owner" || r === "sales_leader" || r === "marketing");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = useNavigate();
  const touchLead = useLeadTouched();
  const qc = useQueryClient();
  const { data, isPending, error, refetch } = useLeads(orgId);
  const { data: paused = [] } = usePausedSources(true);
  // The notice's action is the view's one primary: the header's steps down (DESIGN P22).
  const noticeActs = canManageSources(roles) && paused.length > 0;

  const view = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    const delays = new Map<string, LeadDelay>(
      data.leads.map((l) => [l.id, leadDelay(l, data.sla, now)]),
    );
    const segNames = new Map(data.segments.map((s) => [s.id, s.name]));
    const scores = new Map<string, Score>(
      data.leads.map((l) => [
        l.id,
        scoreLead({ ...l, late: delays.get(l.id)!.late }, data.icps, data.accounts, now, segNames),
      ]),
    );
    const open = data.leads.filter((l) => ["new", "contacted", "mql", "sql"].includes(l.stage));
    const late = open
      .filter((l) => delays.get(l.id)?.late)
      .sort((a, b) => delays.get(b.id)!.daysInStage - delays.get(a.id)!.daysInStage);
    const quarter = quarterOf(now);
    const { start, end } = quarterRange(quarter);
    const cohort = leadCohort(data.leads, start, end);
    const funnel = leadFunnel(cohort, data.deals);
    const bySource = funnelBySource(cohort, data.deals);
    const quals = new Map(data.leads.map((l) => [l.id, leadQualView(l, data.qualSettings)]));
    const pending = open.filter((l) => !l.qualified_at).length;
    return { delays, scores, quals, pending, open, late, quarter, funnel, bySource };
  }, [data]);

  async function move(id: string, stage: string) {
    const lead = data?.leads.find((l) => l.id === id);
    if (!lead || lead.stage === stage) return;
    if (!canMoveLead(lead.stage)) return toast.info(MOVE_COPY.leadIsOpportunity);
    if (!(await confirmLeadStage(lead.company, lead.stage, stage))) return;
    const { data: saved, error } = await supabase
      .from("leads")
      .update({ stage })
      .eq("id", id)
      .select("deal_id")
      .single();
    if (error) return toast.error(errorText(error));
    touchLead(id);
    if (stage === "opportunity" && !saved?.deal_id) toast.error(NO_DEAL_TEXT);
    else if (stage === "opportunity" && saved?.deal_id)
      toast.success(`${lead.company} ya es una oportunidad en el pipeline.`, {
        action: {
          label: "Ver en Pipeline",
          onClick: () => go({ to: "/deals", search: { deal: saved.deal_id! } }),
        },
      });
    qc.invalidateQueries({ queryKey: ["leads"] });
    qc.invalidateQueries({ queryKey: ["deals"] });
    if (stage === "opportunity") return;
    // Every other move says where the lead went; the reversible ones offer «Deshacer» for a few seconds.
    const label = leadStageLabel(stage);
    if (!isReversibleMove({ entity: "lead", from: lead.stage, to: stage }))
      return void toast.info(MOVE_COPY.moved(label), { id: `move-${id}` });
    toast(MOVE_COPY.moved(label), {
      id: `move-${id}`,
      duration: UNDO_MS,
      action: { label: MOVE_COPY.undo, onClick: () => void undoMove(id, lead.stage, stage) },
    });
  }
  async function undoMove(id: string, prevStage: string, movedTo: string) {
    const plan = undoLead({ prevStage, movedTo });
    const { data: rows, error } = await supabase
      .from("leads")
      .update(plan.patch)
      .eq("id", id)
      .eq("stage", plan.onlyIfStage)
      .select("id");
    if (error) return void toast.error(errorText(error));
    if (!rows?.length) return void toast.info(MOVE_COPY.changedMeanwhile, { id: `move-${id}` });
    touchLead(id);
    qc.invalidateQueries({ queryKey: ["leads"] });
    toast.success(MOVE_COPY.undone(leadStageLabel(prevStage)), { id: `move-${id}` });
  }

  const qualify = useQualifyPending(view?.pending ?? 0);
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [slaOpen, setSlaOpen] = useState(false);

  const selected = data?.leads.find((l) => l.id === search.lead);
  const shown = (l: Lead) => !search.late || view?.delays.get(l.id)?.late;
  const segName = (id: string | null) => data?.segments.find((s) => s.id === id)?.name;
  const byDate = search.orden === "fecha";
  // P3: with no lead at all the screen is the illustrated empty only, never next to zero figures.
  const noLeads = !!data && data.leads.length === 0;

  return (
    <Page
      title="Tus leads"
      lede={
        view?.open.length
          ? leadsHeadline({ open: view.open.length, late: view.late.length })
          : undefined
      }
      actionsClassName="max-md:w-full"
      actions={
        // P12: on a phone one row, the primary on the left and «Más acciones» on the right.
        <div className="flex w-full flex-wrap items-center justify-between gap-2 md:contents">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="ml-auto max-md:pr-0 md:ml-0">
                <IconText icon={ChevronDown} className="flex-row-reverse">
                  Más acciones
                </IconText>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {view && qualify.shown && (
                <DropdownMenuItem
                  className="min-h-11 md:hidden"
                  disabled={qualify.busy}
                  onSelect={qualify.run}
                >
                  {qualify.label}
                </DropdownMenuItem>
              )}
              {view && !noLeads && (
                <DropdownMenuItem
                  asChild
                  className={qualify.shown ? "min-h-11 md:min-h-0" : "min-h-11 md:hidden"}
                >
                  <Link to="/leads/entrada" hash={UPLOAD_LEADS_ANCHOR}>
                    Subir CSV
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild className="min-h-11 md:min-h-0">
                <Link to="/leads/entrada">Entrada de leads</Link>
              </DropdownMenuItem>
              {data && (
                <>
                  <DropdownMenuItem
                    className="min-h-11 md:min-h-0"
                    onSelect={() => setWeightsOpen(true)}
                  >
                    Pesos de la calificación
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-11 md:min-h-0"
                    onSelect={() => setSlaOpen(true)}
                  >
                    Plazos por etapa
                  </DropdownMenuItem>
                </>
              )}
              {orgId && (
                <>
                  <DropdownMenuSeparator />
                  <AutoEnrichItem
                    canEdit={roles.some((r) => r === "owner" || r === "sales_leader")}
                    orgId={orgId}
                  />
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {view &&
            !noLeads &&
            (qualify.shown ? (
              <QualifyPending q={qualify} />
            ) : (
              <div className="max-md:hidden">
                <UploadLeadsButton icon={false} />
              </div>
            ))}
          {data && (
            <div className="order-first md:order-none">
              <NewLead
                segments={data.segments}
                variant={noLeads || noticeActs ? "outline" : "default"}
              />
            </div>
          )}
        </div>
      }
    >
      {data && orgId && (
        <>
          <QualSettingsDialog
            settings={data.qualSettings}
            canEdit={canSettings}
            orgId={orgId}
            open={weightsOpen}
            onOpenChange={setWeightsOpen}
          />
          <SlaSettings
            sla={data.sla}
            canEdit={canSettings}
            orgId={orgId}
            open={slaOpen}
            onOpenChange={setSlaOpen}
          />
        </>
      )}
      <PauseNotice sources={paused} canManage={canManageSources(roles)} />
      {!view || !data ? (
        <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="cards">
          {null}
        </ScreenState>
      ) : noLeads ? (
        <Empty
          illustration="leads"
          title="Aún no hay leads"
          action={<UploadLeadsButton variant={noticeActs ? "outline" : "default"} />}
        >
          Sube un CSV, créalos a mano o conéctalos en{" "}
          <Link to="/leads/entrada" className="underline">
            Entrada de leads
          </Link>
          .
        </Empty>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
            <Kpi
              size="compact"
              label="Leads abiertos"
              value={String(view.open.length)}
              hint="Nuevo, Contactado, MQL y SQL"
            />
            <Kpi
              size="compact"
              label="Retrasados"
              value={String(view.late.length)}
              hint={
                view.open.length
                  ? `${pct(view.late.length / view.open.length)} de los abiertos`
                  : "Sin leads abiertos"
              }
              hintTone={view.late.length ? "alarm" : undefined}
            />
            <Kpi
              size="compact"
              label={`Lead → Oportunidad ${view.quarter}`}
              value={view.funnel.total ? pct(view.funnel.steps[4].fromStart) : "—"}
              hint={
                view.funnel.medianDays.opportunity != null
                  ? `Mediana ${view.funnel.medianDays.opportunity.toFixed(1)} días hasta oportunidad`
                  : `${view.funnel.total} leads este trimestre`
              }
            />
            <Kpi
              size="compact"
              label={`Lead → Ganado ${view.quarter}`}
              value={view.funnel.total ? pct(view.funnel.steps[5].fromStart) : "—"}
              hint={`${view.funnel.steps[5].count} ganados de ${view.funnel.total} leads`}
            />
          </div>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl">Pipeline de leads</h2>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={search.vista === "lista" ? "outline" : "default"}
                    onClick={() => navigate({ search: (p) => ({ ...p, vista: undefined }) })}
                  >
                    Tablero
                  </Button>
                  <Button
                    size="sm"
                    variant={search.vista === "lista" ? "default" : "outline"}
                    onClick={() => navigate({ search: (p) => ({ ...p, vista: "lista" }) })}
                  >
                    Listado
                  </Button>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={!byDate}
                    onCheckedChange={(v) =>
                      navigate({ search: (p) => ({ ...p, orden: v ? undefined : "fecha" }) })
                    }
                  />
                  Por puntuación
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={!!search.late}
                    onCheckedChange={(v) =>
                      navigate({ search: (p) => ({ ...p, late: v || undefined }) })
                    }
                  />
                  Solo retrasados
                </label>
              </div>
            </div>
            {search.vista === "lista" ? (
              (() => {
                const rows = data.leads.filter(shown);
                const sorted = byDate
                  ? rows
                  : [...rows].sort(byScore((l) => view.scores.get(l.id)!));
                return (
                  <LeadsListShell
                    ids={sorted.map((l) => l.id)}
                    csv={(sel) => ({
                      header: ["Empresa", "Contacto", "Email", "Etapa", "Seguimiento"],
                      rows: sorted
                        .filter((l) => sel.has(l.id))
                        .map((l) => [
                          l.company,
                          l.contact_name,
                          l.email,
                          COLUMNS.find((c) => c.id === l.stage)?.label ?? l.stage,
                          l.next_step_at,
                        ]),
                    })}
                  >
                    {(pick) => (
                      <>
                        {/* D1: cards below md. */}
                        <ul className="divide-y border-t md:hidden">
                          {sorted.map((l) => (
                            <li key={l.id} className="flex min-w-0 items-start gap-3 py-3">
                              <span className="pt-1">
                                <SelectBox
                                  checked={pick.has(l.id)}
                                  onChange={() => pick.flip(l.id)}
                                  label={`Seleccionar ${l.company}`}
                                />
                              </span>
                              <button
                                type="button"
                                className="min-w-0 flex-1 text-left"
                                onClick={() => navigate({ search: (p) => ({ ...p, lead: l.id }) })}
                              >
                                <span className="flex min-w-0 items-center font-medium">
                                  <CompanyLogo
                                    domain={l.email}
                                    size={16}
                                    className="mr-1.5 shrink-0"
                                  />
                                  <span className="truncate">{l.company}</span>
                                </span>
                                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                  {[l.contact_name, COLUMNS.find((c) => c.id === l.stage)?.label]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                                <span className="mt-1 block">
                                  <ScoreBadge score={view.scores.get(l.id)!} />
                                </span>
                              </button>
                              <LeadQuickActions lead={l} onMove={move} />
                            </li>
                          ))}
                        </ul>
                        <div className="hidden overflow-x-auto border-t md:block">
                          <table className="w-full text-sm">
                            <thead className="border-b text-left">
                              <tr>
                                <th className="w-10 px-3 py-3">
                                  <SelectBox
                                    checked={pick.all}
                                    onChange={pick.flipAll}
                                    label="Seleccionar todos"
                                  />
                                </th>
                                {[
                                  "Empresa",
                                  "Contacto",
                                  "Etapa",
                                  "Puntuación",
                                  "En etapa",
                                  "Seguimiento",
                                  "",
                                ].map((h) => (
                                  <th key={h} className="eyebrow px-3 py-3">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sorted.map((l) => {
                                const d = view.delays.get(l.id)!;
                                const closed =
                                  l.stage === "opportunity" || l.stage === "disqualified";
                                return (
                                  <tr
                                    key={l.id}
                                    className="cursor-pointer border-b hover:bg-muted/40"
                                    onClick={() =>
                                      navigate({ search: (p) => ({ ...p, lead: l.id }) })
                                    }
                                  >
                                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                      <SelectBox
                                        checked={pick.has(l.id)}
                                        onChange={() => pick.flip(l.id)}
                                        label={`Seleccionar ${l.company}`}
                                      />
                                    </td>
                                    <td className="px-3 py-2">
                                      <span className="font-medium">
                                        <CompanyLogo
                                          domain={l.email}
                                          size={16}
                                          className="mr-1.5 -mt-0.5"
                                        />
                                        {l.company}
                                      </span>
                                      {segName(l.segment_id) && (
                                        <span className="block text-xs text-muted-foreground">
                                          {segName(l.segment_id)}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2 text-xs">
                                      {l.contact_name ?? "—"}
                                      {l.email && (
                                        <span className="block text-muted-foreground">
                                          {l.email}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                      <NativeSelect
                                        density="compact"
                                        aria-label="Etapa"
                                        value={l.stage}
                                        onChange={(e) => move(l.id, e.target.value)}
                                      >
                                        {COLUMNS.map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.label}
                                          </option>
                                        ))}
                                      </NativeSelect>
                                    </td>
                                    <td className="px-3 py-2">
                                      <ScoreBadge score={view.scores.get(l.id)!} />
                                    </td>
                                    <td
                                      className={`px-3 py-2 font-mono text-xs ${d.late ? "text-signal" : ""}`}
                                    >
                                      {closed
                                        ? "—"
                                        : `${Math.floor(d.daysInStage)} d${d.late ? " · tarde" : ""}`}
                                    </td>
                                    <td className="px-3 py-2 text-xs">{l.next_step_at ?? "—"}</td>
                                    <td
                                      className="px-3 py-2 text-right"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <LeadQuickActions lead={l} onMove={move} />
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {sorted.length === 0 && (
                            <p className="py-4 text-sm text-muted-foreground">
                              No hay leads con este filtro.
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </LeadsListShell>
                );
              })()
            ) : (
              <BoardDnd
                cardLabel={(id) => data.leads.find((l) => l.id === id)?.company ?? ""}
                columnLabel={leadStageLabel}
                onMove={(id, stageId) => void move(id, stageId)}
              >
                <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-4 md:snap-none">
                  {COLUMNS.map((st) => {
                    const all = data.leads.filter((l) => l.stage === st.id);
                    const col = byDate
                      ? all.filter(shown)
                      : [...all.filter(shown)].sort(byScore((l) => view.scores.get(l.id)!));
                    const lateN = all.filter((l) => view.delays.get(l.id)?.late).length;
                    const capped =
                      st.id === "opportunity" || st.id === "disqualified" ? col.slice(0, 25) : col;
                    return (
                      <DropColumn
                        key={st.id}
                        id={st.id}
                        className={`w-[80vw] max-w-72 shrink-0 snap-start rounded-lg p-2 md:w-auto md:min-w-40 md:max-w-none md:flex-1 ${st.id === "disqualified" ? "bg-muted/30" : "bg-muted/60"}`}
                      >
                        <div className="flex items-center justify-between gap-2 px-2 py-2">
                          <span className="eyebrow">{st.label}</span>
                          <span className="shrink-0 font-mono text-xs">
                            {all.length}
                            {lateN ? (
                              <span className="ml-1 text-signal">· {lateN} tarde</span>
                            ) : null}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {capped.map((l) => {
                            const d = view.delays.get(l.id)!;
                            return (
                              <DragCard key={l.id} id={l.id} column={st.id}>
                                {({ dragging, ...drag }) => (
                                  <div className="relative">
                                    <button
                                      {...drag}
                                      onClick={() =>
                                        navigate({ search: (p) => ({ ...p, lead: l.id }) })
                                      }
                                      className={`block w-full rounded-md border bg-card p-3 pb-9 text-left text-sm hover:border-signal ${dragging ? "opacity-40" : ""} ${d.late ? "border-signal/60" : ""}`}
                                    >
                                      <span className="flex items-start justify-between gap-2">
                                        <span className="break-words font-medium">
                                          <CompanyLogo
                                            domain={l.email}
                                            size={16}
                                            className="mr-1.5 -mt-0.5"
                                          />
                                          {l.company}
                                        </span>
                                        <ScoreBadge score={view.scores.get(l.id)!} />
                                      </span>
                                      {(l.contact_name || l.email) && (
                                        <span className="block truncate text-xs text-muted-foreground">
                                          {l.contact_name ?? l.email}
                                        </span>
                                      )}
                                      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                        {l.source && (
                                          <span className="rounded bg-muted px-1.5 py-0.5">
                                            {l.source}
                                          </span>
                                        )}
                                        {segName(l.segment_id) && (
                                          <span className="rounded bg-muted px-1.5 py-0.5">
                                            {segName(l.segment_id)}
                                          </span>
                                        )}
                                        {st.id !== "opportunity" && st.id !== "disqualified" && (
                                          <span className="font-mono">
                                            {Math.floor(d.daysInStage)} d
                                          </span>
                                        )}
                                      </span>
                                      {st.id !== "opportunity" &&
                                        st.id !== "disqualified" &&
                                        view.quals.get(l.id)?.move && (
                                          <span className="mt-1.5 block">
                                            <QualTag view={view.quals.get(l.id)!} />
                                          </span>
                                        )}
                                      {d.late && (
                                        <span className="mt-2 flex items-start gap-1 text-xs text-signal">
                                          {delayText(d)}
                                        </span>
                                      )}
                                      {!d.late &&
                                        l.next_step_at &&
                                        st.id !== "opportunity" &&
                                        st.id !== "disqualified" && (
                                          <span className="mt-1 block text-xs text-muted-foreground">
                                            Seguimiento {l.next_step_at}
                                          </span>
                                        )}
                                    </button>
                                    <span className="absolute bottom-2 right-3">
                                      <LeadQuickActions lead={l} onMove={move} />
                                    </span>
                                  </div>
                                )}
                              </DragCard>
                            );
                          })}
                          {capped.length < col.length && (
                            <p className="px-2 text-xs text-muted-foreground">
                              +{col.length - capped.length} más
                            </p>
                          )}
                        </div>
                      </DropColumn>
                    );
                  })}
                </div>
              </BoardDnd>
            )}
            <p className="text-xs text-muted-foreground">
              <span className="md:hidden">Desliza para ver todas las etapas. </span>La puntuación es
              el encaje con el ICP (70 %) más la actividad reciente (30 %); ábrelo para ver por qué
              y la calificación con IA (encaje, intención y cargo) con la etapa que propone.
              Arrastra un lead, usa «Mover a…» en su menú de acciones o ábrelo para cambiar su
              etapa. Al pasarlo a Oportunidad se crea su deal en la primera etapa del pipeline.
            </p>
          </section>

          <section className="rounded-2xl border bg-card p-5 shadow-soft">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-2xl">Conversión de los leads de {view.quarter}</h2>
              <Link to="/metrics" className="text-sm underline-offset-2 hover:underline">
                Ver el embudo completo en Métricas →
              </Link>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-2">
              {view.funnel.steps.map((s, i) => (
                <div key={s.id} className="rounded-md bg-muted/50 p-3">
                  <p className="eyebrow">{s.label}</p>
                  <p className="font-display text-3xl">{s.count}</p>
                  <p className="text-xs text-muted-foreground">
                    {i === 0
                      ? "entraron"
                      : [
                          s.fromPrev != null && s.count > s.direct
                            ? `${pct(s.fromPrev)} del paso anterior`
                            : "",
                          s.direct > 0 ? `${s.direct} entrada directa` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={`Retrasos (${view.late.length})`}>
              {view.late.length === 0 ? (
                <Muted>
                  Ningún lead va con retraso. Los plazos actuales son:{" "}
                  {LEAD_STAGES.slice(0, 4)
                    .map((s) => `${s.label} ${data.sla[s.id as keyof typeof data.sla]} d`)
                    .join(" · ")}
                  .
                </Muted>
              ) : (
                view.late.slice(0, 12).map((l) => (
                  <button
                    key={l.id}
                    onClick={() => navigate({ search: (p) => ({ ...p, lead: l.id }) })}
                    className="flex w-full flex-col items-start gap-1 border-b py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 text-left text-sm last:border-0 hover:text-signal"
                  >
                    <span className="min-w-0 break-words">
                      <span className="font-medium">{l.company}</span>{" "}
                      <span className="text-xs text-muted-foreground">
                        · {leadStageLabel(l.stage)}
                      </span>
                    </span>
                    <span className="font-mono text-xs text-signal sm:text-right">
                      {delayText(view.delays.get(l.id)!)}
                    </span>
                  </button>
                ))
              )}
            </Panel>
            <Panel title={`Conversión por origen · ${view.quarter}`}>
              {view.bySource.length === 0 ? (
                <Muted>Sin leads este trimestre.</Muted>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left">
                      <tr>
                        {["Origen", "Leads", "SQL", "Oport.", "Ganado"].map((h) => (
                          <th key={h} className="eyebrow pb-2 pr-3 last:pr-0 md:pr-0">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {view.bySource.map((g) => (
                        <tr
                          key={g.key}
                          className="border-t [&>td:not(:last-child)]:pr-3 md:[&>td]:pr-0"
                        >
                          <td className="py-2">{g.key}</td>
                          <td className="font-mono">{g.total}</td>
                          <td className="font-mono">{g.counts.sql}</td>
                          <td className="font-mono">{pct(g.toOpportunity)}</td>
                          <td className="font-mono">{pct(g.toWon)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
      <Sheet
        open={!!selected}
        onOpenChange={(o) => !o && navigate({ search: (p) => ({ ...p, lead: undefined }) })}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {selected && data && (
            <LeadDetail
              lead={selected}
              data={data}
              score={view?.scores.get(selected.id)}
              canDelete={roles.includes("owner")}
              onClose={() => navigate({ search: (p) => ({ ...p, lead: undefined }) })}
            />
          )}
        </SheetContent>
      </Sheet>
    </Page>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

/** D1: selection state for the list view plus its action bar. */
function LeadsListShell({
  ids,
  csv,
  children,
}: {
  ids: string[];
  csv: (sel: ReadonlySet<string>) => {
    header: string[];
    rows: (string | number | null | undefined)[][];
  };
  children: (pick: ReturnType<typeof useSelection>) => React.ReactNode;
}) {
  const pick = useSelection(ids);
  return (
    <>
      {children(pick)}
      <SelectionBar
        count={pick.sel.size}
        onClear={pick.clear}
        filename="leads.csv"
        csv={() => csv(pick.sel)}
      />
    </>
  );
}
