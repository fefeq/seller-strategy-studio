import { Trash2 } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { Kpi } from "@/components/page";
import { DataMark } from "@/components/metrics/data-mark";
import { NativeSelect } from "@/components/native-select";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency, useMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScreenState } from "@/components/page";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { parseCsv, normEmail, readCsvText } from "@/lib/dedupe";
import {
  cohort,
  funnelBySegment,
  funnelStats,
  parseDateCell,
  type FunnelStats,
} from "@/lib/self-service";
import { quarterRange } from "@/lib/metrics";
import { errorText } from "@/lib/errors";
import { DateField as SpanishDate } from "@/components/date-field";

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const days = (n: number) => `${n.toFixed(1)} d`;
/** Median days as a figure, or «Sin dato · motivo» (SDD-20261109-metrics-sin-dato-rest). */
const dd = (n: number | null, reason: string) =>
  n == null ? <DataMark state="sin_dato" reason={reason} /> : days(n);
const noSignups = <DataMark state="sin_dato" reason="sin registros en el periodo" />;
const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

export function SelfServiceFunnel({ quarter }: { quarter: string }) {
  const { money } = useCurrency();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["trials", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const [t, s] = await Promise.all([
        supabase.from("trials").select("*").order("signed_up_at", { ascending: false }),
        supabase.from("segments").select("id,name").order("acv_min", { ascending: true }),
      ]);
      const failed = t.error ?? s.error;
      if (failed) throw failed;
      return { trials: t.data ?? [], segments: s.data ?? [] };
    },
  });

  const view = useMemo(() => {
    if (!data) return null;
    const { start, end } = quarterRange(quarter);
    const c = cohort(data.trials, start, end);
    return { total: funnelStats(c), bySeg: funnelBySegment(c) };
  }, [data, quarter]);

  const segName = (id: string | null) =>
    id ? (data?.segments.find((s) => s.id === id)?.name ?? "Segmento eliminado") : "Sin segmento";
  const rows = view?.bySeg ?? [];
  const best = (k: keyof FunnelStats, low = false) => {
    const vals = rows.filter((r) => r.signups > 0 && r[k] != null).map((r) => r[k] as number);
    if (rows.length < 2 || !vals.length) return null;
    return low ? Math.min(...vals) : Math.max(...vals);
  };
  const bestAct = best("activationRate"),
    bestPaid = best("trialToPaid"),
    bestA2P = best("activatedToPaid"),
    bestTtp = best("medianDaysToPurchase", true);
  const mark = (v: number | null, b: number | null) =>
    b != null && v === b ? "font-medium text-primary" : "";

  const t = view?.total;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Self-service · PLG</p>
          <h2 className="text-3xl">Funnel self-service {quarter}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cohorte de registros del trimestre: cuántos se activan, cuántos pasan a pago y cuánto
            tardan.{" "}
            {(data?.trials ?? []).some((t) => t.source === "PostHog") ? (
              "Las altas llegan solas desde tu PostHog."
            ) : (
              <>
                Para llenarlo solo,{" "}
                <Link to="/integrations" className="underline">
                  conecta tu PostHog en Conexiones
                </Link>
                .
              </>
            )}
          </p>
        </div>
        <ManageTrials trials={data?.trials ?? []} segments={data?.segments ?? []} />
      </div>

      <ScreenState isPending={isPending} error={error} refetch={refetch} skeleton="cards">
        {t && (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Kpi
                size="normal"
                label="Activación"
                value={t.signups ? pct(t.activationRate) : noSignups}
                hint={`${t.activated} de ${t.signups} registros`}
              />
              <Kpi
                size="normal"
                label="Prueba → pago"
                value={t.signups ? pct(t.trialToPaid) : noSignups}
                hint={`${t.paid} ${t.paid === 1 ? "cliente" : "clientes"} · activados → pago${t.activated ? ` ${pct(t.activatedToPaid)}` : ": sin activados"}`}
              />
              <Kpi
                size="normal"
                label="Tiempo hasta la compra"
                value={dd(t.medianDaysToPurchase, "sin compras")}
                hint={`Mediana · activación en ${t.medianDaysToActivate == null ? "sin dato" : days(t.medianDaysToActivate)}`}
              />
              <Kpi
                size="normal"
                label="MRR nuevo self-service"
                value={money(t.newMrr)}
                hint={t.paid ? `${money(t.newMrr / t.paid)} por cliente` : "Sin pagos todavía"}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <div className="rounded-2xl border bg-card p-5 shadow-soft">
                <h3 className="mb-4 text-2xl">Embudo</h3>
                {t.signups === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Sin registros en {quarter}. Añádelos o importa un CSV desde «Gestionar
                    registros».
                  </p>
                ) : (
                  <div className="space-y-3">
                    <Step label="Registros / pruebas" n={t.signups} ratio={1} />
                    <Step
                      label="Activados"
                      n={t.activated}
                      ratio={t.activationRate}
                      note={pct(t.activationRate)}
                    />
                    <Step label="Pago" n={t.paid} ratio={t.trialToPaid} note={pct(t.trialToPaid)} />
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-2xl border bg-card p-5 shadow-soft">
                <h3 className="mb-3 text-2xl">Comparativa por segmento</h3>
                {rows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin datos para comparar.</p>
                ) : (
                  <table className="w-full text-sm [&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-10 [&_tr>*:first-child]:bg-background">
                    <thead>
                      <tr className="border-b text-left text-xs text-muted-foreground">
                        <th className="py-2 pr-3 font-normal">Segmento</th>
                        <th className="py-2 pr-3 text-right font-normal">Registros</th>
                        <th className="py-2 pr-3 text-right font-normal">Activación</th>
                        <th className="py-2 pr-3 text-right font-normal">Prueba→pago</th>
                        <th className="py-2 pr-3 text-right font-normal">Activado→pago</th>
                        <th className="py-2 pr-3 text-right font-normal">Días a compra</th>
                        <th className="py-2 text-right font-normal">MRR nuevo</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono text-xs">
                      {rows.map((r) => (
                        <tr key={r.segment_id ?? "none"} className="border-b last:border-0">
                          <td className="py-2 pr-3 font-sans text-sm">{segName(r.segment_id)}</td>
                          <td className="py-2 pr-3 text-right">{r.signups}</td>
                          <td className={`py-2 pr-3 text-right ${mark(r.activationRate, bestAct)}`}>
                            {pct(r.activationRate)}
                          </td>
                          <td className={`py-2 pr-3 text-right ${mark(r.trialToPaid, bestPaid)}`}>
                            {pct(r.trialToPaid)}
                          </td>
                          <td
                            className={`py-2 pr-3 text-right ${mark(r.activatedToPaid, bestA2P)}`}
                          >
                            {r.activated ? (
                              pct(r.activatedToPaid)
                            ) : (
                              <DataMark state="sin_dato" reason="sin activados" />
                            )}
                          </td>
                          <td
                            className={`py-2 pr-3 text-right ${mark(r.medianDaysToPurchase, bestTtp)}`}
                          >
                            {dd(r.medianDaysToPurchase, "sin compras")}
                          </td>
                          <td className="py-2 text-right">{money(r.newMrr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {rows.length > 1 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    En color, el mejor segmento de cada columna. Días a compra = mediana desde el
                    registro hasta el pago.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </ScreenState>
    </section>
  );
}

function Step({
  label,
  n,
  ratio,
  note,
}: {
  label: string;
  n: number;
  ratio: number;
  note?: string;
}) {
  return (
    <div>
      <div className="flex justify-between gap-3 text-sm">
        <span className="min-w-0">{label}</span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {n}
          {note ? ` · ${note}` : ""}
        </span>
      </div>
      <div className="mt-1 h-7 rounded bg-muted">
        <div
          className="h-full rounded bg-primary transition-all"
          style={{ width: `${Math.max(n ? 2 : 0, Math.round(ratio * 100))}%` }}
        />
      </div>
    </div>
  );
}

type TrialRow = {
  id: string;
  email: string;
  company: string;
  segment_id: string | null;
  source: string;
  signed_up_at: string;
  activated_at: string | null;
  converted_at: string | null;
  mrr: number | null;
};
type Seg = { id: string; name: string };

function ManageTrials({ trials, segments }: { trials: TrialRow[]; segments: Seg[] }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const isOwner = me?.roles.includes("owner");
  const [q, setQ] = useState("");
  const [form, setForm] = useState({
    email: "",
    company: "",
    segment_id: "",
    signed_up_at: new Date().toISOString().slice(0, 10),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["trials"] });

  async function add() {
    const signed = parseDateCell(form.signed_up_at);
    if (!signed) return toast.error("Fecha de alta no válida.");
    const { error } = await supabase.from("trials").insert({
      email: normEmail(form.email) ?? "",
      company: form.company.trim(),
      segment_id: form.segment_id || null,
      signed_up_at: signed,
    });
    if (error)
      return toast.error(
        error.code === "23505" ? "Ya existe un registro con ese email" : errorText(error),
      );
    setForm((f) => ({ ...f, email: "", company: "" }));
    toast.success("Registro añadido.");
    refresh();
  }

  async function patch(id: string, values: Partial<TrialRow>) {
    const { error } = await supabase.from("trials").update(values).eq("id", id);
    if (error)
      return toast.error(
        error.code === "23514" ? "La fecha no puede ser anterior al alta" : errorText(error),
      );
    refresh();
  }

  async function remove(id: string) {
    const { error } = await supabase.from("trials").delete().eq("id", id);
    if (error) return toast.error(errorText(error));
    refresh();
  }

  async function onFile(file: File) {
    const segByName = new Map(segments.map((s) => [s.name.trim().toLowerCase(), s.id]));
    const byEmail = new Map(
      trials.filter((t) => t.email).map((t) => [t.email.toLowerCase(), t.id]),
    );
    let inserted = 0,
      updated = 0,
      skipped = 0;
    for (const r of parseCsv(await readCsvText(file))) {
      const email = normEmail(r.email || r.correo) ?? "";
      const signed = parseDateCell(r.alta || r.signup || r.signed_up_at || r.registro);
      const segRaw = (r.segmento || r.segment || "").trim().toLowerCase();
      const row = {
        email,
        company: (r.empresa || r.company || "").trim(),
        segment_id: segRaw ? (segByName.get(segRaw) ?? null) : null,
        source: (r.fuente || r.source || "").trim(),
        plan: (r.plan || "").trim(),
        activated_at: parseDateCell(r.activacion || r["activación"] || r.activated_at),
        converted_at: parseDateCell(r.pago || r.converted_at || r.paid),
        mrr: r.mrr ? Number(r.mrr.replace(",", ".")) || null : null,
      };
      const existing = email ? byEmail.get(email) : undefined;
      if (existing) {
        const { error } = await supabase
          .from("trials")
          .update({ ...row, ...(signed ? { signed_up_at: signed } : {}) })
          .eq("id", existing);
        if (error) skipped++;
        else updated++;
      } else {
        if (!signed) {
          skipped++;
          continue;
        }
        const { error } = await supabase.from("trials").insert({ ...row, signed_up_at: signed });
        if (error) skipped++;
        else inserted++;
        if (!error && email) byEmail.set(email, "pending");
      }
    }
    toast.success(`${inserted} añadidos · ${updated} actualizados · ${skipped} omitidos.`);
    refresh();
  }

  const list = trials
    .filter((t) => !q || `${t.email} ${t.company}`.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 100);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Gestionar registros</Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-3xl">
        <SheetHeader>
          <SheetTitle>Registros self-service</SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-6">
          <div className="space-y-2 rounded-lg border p-4">
            <p className="eyebrow">Añadir registro</p>
            <div className="grid gap-2 sm:grid-cols-4">
              <Input
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                placeholder="Empresa"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
              />
              <NativeSelect
                aria-label="Segmento del registro"
                value={form.segment_id}
                onChange={(e) => setForm({ ...form, segment_id: e.target.value })}
              >
                <option value="">Sin segmento</option>
                {segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
              <SpanishDate
                aria-label="Fecha de alta"
                value={form.signed_up_at || null}
                onChange={(iso) => setForm({ ...form, signed_up_at: iso ?? "" })}
              />
            </div>
            <Button size="sm" onClick={add}>
              Añadir
            </Button>
          </div>

          <div className="space-y-2 rounded-lg border p-4">
            <p className="eyebrow">Importar CSV</p>
            <p className="text-xs text-muted-foreground">
              Columnas: email, empresa, segmento (nombre exacto), fuente, plan, alta, activacion,
              pago, mrr. Fechas AAAA-MM-DD o DD/MM/AAAA. Si el email ya existe, se actualiza.
            </p>
            <Input
              type="file"
              accept=".csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
                e.target.value = "";
              }}
            />
          </div>

          <div className="space-y-2">
            <Input
              placeholder="Buscar por email o empresa"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {list.length === 0 && <p className="text-sm text-muted-foreground">Sin registros.</p>}
            {list.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-2 items-end gap-2 border-b py-2 text-sm sm:grid-cols-[1.4fr_1fr_1fr_1fr_0.8fr_auto] sm:items-center"
              >
                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <p className="truncate">{t.company || t.email || "Sin nombre"}</p>
                  <NativeSelect
                    aria-label="Segmento del registro"
                    density="compact"
                    className="mt-1 w-full"
                    value={t.segment_id ?? ""}
                    onChange={(e) => patch(t.id, { segment_id: e.target.value || null })}
                  >
                    <option value="">Sin segmento</option>
                    {segments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <DateField
                  label="Alta"
                  value={t.signed_up_at}
                  onSave={(v) => v && patch(t.id, { signed_up_at: v })}
                />
                <DateField
                  label="Activación"
                  value={t.activated_at}
                  onSave={(v) => patch(t.id, { activated_at: v })}
                />
                <DateField
                  label="Pago"
                  value={t.converted_at}
                  onSave={(v) => patch(t.id, { converted_at: v })}
                />
                <label className="text-xs text-muted-foreground">
                  MRR
                  <Input
                    type="number"
                    min={0}
                    className="h-10 md:h-8"
                    defaultValue={t.mrr ?? ""}
                    key={`${t.id}-${t.mrr}`}
                    onBlur={(e) =>
                      patch(t.id, { mrr: e.target.value === "" ? null : Number(e.target.value) })
                    }
                  />
                </label>
                {isOwner ? (
                  <Button variant="ghost" size="sm" onClick={() => remove(t.id)}>
                    <IconText icon={Trash2}>Borrar</IconText>
                  </Button>
                ) : (
                  <span />
                )}
              </div>
            ))}
            {trials.length > 100 && (
              <p className="text-xs text-muted-foreground">
                Mostrando 100 de {trials.length}. Usa la búsqueda.
              </p>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DateField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string | null;
  onSave: (iso: string | null) => void;
}) {
  return (
    <label className="text-xs text-muted-foreground">
      {label}
      <SpanishDate
        className="h-10 md:h-8"
        value={toDateInput(value) || null}
        onChange={(iso) => onSave(iso ? parseDateCell(iso) : null)}
      />
    </label>
  );
}
