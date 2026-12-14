import { NativeSelect } from "@/components/native-select";
import { useMemo, useState, type ComponentProps } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, Ban, Check, Clock } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { decideSuggestion } from "@/lib/agent.functions";
import {
  canViewStrategy,
  limitStrategy,
  parseStrategy,
  canAcceptStrategy,
  ONLY_LEADER_ACCEPTS,
} from "@/lib/strategy-suggestions";
import {
  STATUS_LABEL,
  ageDays,
  boardSummary,
  byOwner,
  canActOnSuggestion,
  canSeeTeam,
  closedSummary,
  isOverdue,
} from "@/lib/suggestion-board";
import { OUTCOMES_KEY, OutcomeChips, useMarkOutcome } from "@/components/outcomes/outcome-chips";
import { outcomeLabel, toOutcome } from "@/lib/suggestion-outcomes";
import { loadOutcomes } from "@/lib/suggestion-outcomes-data";
import { linkTarget } from "@/lib/proactive/resolve";
import { errorText } from "@/lib/errors";
import { actionTool } from "@/lib/json";
import { StrategyBadge, StrategyEvidence } from "@/components/strategy-evidence";
import { ExecuteDialog, executeKind } from "@/components/strategy-execute";

const PRIO: Record<number, string> = { 1: "Urgente", 2: "Importante", 3: "Cuando puedas" };

/** The «Últimos 30 días» counts, singular for one. */
export function closedLabels(c: { done: number; solved: number; dismissed: number }) {
  const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;
  return {
    done: n(c.done, "hecha", "hechas"),
    solved: n(c.solved, "resuelta sola", "resueltas solas"),
    dismissed: n(c.dismissed, "descartada", "descartadas"),
  };
}

export function SuggestionBoard() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const myId = me?.user.id;
  const leader = canSeeTeam(me?.roles ?? []);
  const qc = useQueryClient();
  const decide = useServerFn(decideSuggestion);
  const [owner, setOwner] = useState("all");
  const [status, setStatus] = useState("open");
  const [prio, setPrio] = useState("all");
  const [grouped, setGrouped] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  // Accepting an experiment or a commercial action opens the form first; the decision is sent when it is confirmed (CA-35, CA-36).
  // A copy of the row, not just its id: a refetch can drop the row while the form is open, and the form must keep what was typed.
  const [executing, setExecuting] = useState<ComponentProps<typeof ExecuteDialog>["s"] | null>(
    null,
  );

  const { data } = useQuery({
    queryKey: ["suggestions", "board", orgId, (me?.roles ?? []).join(",")],
    enabled: !!orgId,
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const [s, m] = await Promise.all([
        supabase
          .from("suggestions")
          .select(
            "id,title,body,priority,link,action,status,user_id,created_at,updated_at,snoozed_until,detector,dedupe_key,strategy",
          )
          .eq("org_id", orgId!)
          .or(`status.in.(pending,snoozed),updated_at.gte.${since}`)
          .order("priority")
          .order("created_at")
          .limit(500),
        supabase.from("org_members").select("user_id").eq("org_id", orgId!),
      ]);
      const ids = (m.data ?? []).map((x) => x.user_id);
      const { data: p } = ids.length
        ? await supabase.from("profiles").select("id,full_name").in("id", ids)
        : { data: [] };
      return {
        items: (s.data ?? []).filter((r) => canViewStrategy(r, me?.roles ?? [])),
        members: (p ?? []).map((x) => ({ id: x.id, name: x.full_name || "Sin nombre" })),
      };
    },
  });

  const name = (id: string | null) =>
    id ? (data?.members.find((m) => m.id === id)?.name ?? "Ex-miembro") : "Sin responsable";
  // CA-7: strategic suggestions beyond the cap of 7 stay out of the counters too, so the numbers match the list.
  const items = useMemo(() => {
    const all = data?.items ?? [];
    const shown = new Set(limitStrategy(all, new Date()).map((r) => r.id));
    return all.filter(
      (r) => !(parseStrategy(r.strategy) && r.status === "pending" && !shown.has(r.id)),
    );
  }, [data?.items]);
  const summary = useMemo(() => boardSummary(items), [items]);
  const closed = useMemo(() => closedSummary(items), [items]);
  const groups = useMemo(() => byOwner(items), [items]);
  const filtered = items.filter(
    (s) =>
      (status === "open"
        ? s.status === "pending" || s.status === "snoozed"
        : status === "closed"
          ? !["pending", "snoozed"].includes(s.status)
          : s.status === status) &&
      (owner === "all" || (owner === "none" ? !s.user_id : s.user_id === owner)) &&
      (prio === "all" || String(s.priority) === prio),
  );
  // CA-7: at most 7 open strategic suggestions, also on this list (closed and postponed views show everything).
  const rows =
    status === "open" || status === "pending" ? limitStrategy(filtered, new Date()) : filtered;

  async function assign(id: string, userId: string | null) {
    const { error } = await supabase.from("suggestions").update({ user_id: userId }).eq("id", id);
    if (error) return toast.error(errorText(error));
    toast.success(userId ? `Asignada a ${name(userId)}` : "Sin responsable");
    qc.invalidateQueries({ queryKey: ["suggestions"] });
  }
  async function act(id: string, decision: "approve" | "snooze" | "dismiss") {
    try {
      // The optional reason only travels with strategic suggestions (it goes to the decision log).
      const reason = reasons[id]?.trim();
      toast.success(
        (await decide({ data: { id, decision, ...(reason ? { reason } : {}) } })).message,
      );
      qc.invalidateQueries();
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  // specs/sugerencia-resultado (D6, D8, E9): «Resultado» only with «Hechas» or «Resueltas solas».
  const withOutcome = status === "approved" || status === "resolved";
  const outcomeIds = withOutcome ? rows.map((r) => r.id) : [];
  const outcomes = useQuery({
    queryKey: [...OUTCOMES_KEY, "board", orgId, [...outcomeIds].sort().join(",")],
    enabled: !!orgId && outcomeIds.length > 0,
    queryFn: () => loadOutcomes(supabase, outcomeIds),
  });
  const marks = useMarkOutcome();
  type Row = (typeof rows)[number];
  const outcomeCell = (s: Row, size: "default" | "sm") => {
    // Varo V10: the shape of the chips while they load, never a word that jumps.
    if (outcomes.isPending)
      return (
        <div role="status" aria-busy="true" className="grid grid-cols-2 gap-1.5 md:gap-2">
          <span className="sr-only">Cargando…</span>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-full md:h-9" />
          ))}
        </div>
      );
    if (outcomes.isError)
      return (
        <div className="space-y-1">
          <p className="text-meta">No pudimos cargar el resultado.</p>
          <Button size="sm" variant="outline" onClick={() => void outcomes.refetch()}>
            Reintentar
          </Button>
        </div>
      );
    const o = outcomes.data?.find((x) => x.suggestion_id === s.id);
    const stored = toOutcome(o?.outcome);
    if (myId && canActOnSuggestion(s, myId, me?.roles ?? []))
      return (
        <OutcomeChips
          size={size}
          value={marks.valueOf(s.id, stored)}
          label={`Resultado de: ${s.title}`}
          onChange={(next) => marks.mark(s.id, next, stored)}
        />
      );
    // Without permission to correct: quiet text, never dimmed chips (E9).
    return stored ? (
      <p>
        {outcomeLabel(stored)}
        {o && <span className="text-meta block">marcó {name(o.recorded_by)}</span>}
      </p>
    ) : (
      <p className="text-meta">Sin marcar</p>
    );
  };
  // Shared by the table (md+) and the phone cards.
  const ownerCell = (s: Row) =>
    leader && ["pending", "snoozed"].includes(s.status) ? (
      <NativeSelect
        value={s.user_id ?? ""}
        onChange={(e) => assign(s.id, e.target.value || null)}
        aria-label="Asignar responsable"
      >
        <option value="">Sin responsable</option>
        {data?.members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </NativeSelect>
    ) : (
      <div>
        <p className={s.user_id ? "" : "text-signal"}>{name(s.user_id)}</p>
        {!s.user_id && ["pending", "snoozed"].includes(s.status) && myId && (
          <Button size="sm" variant="outline" className="mt-1" onClick={() => assign(s.id, myId)}>
            Me la quedo
          </Button>
        )}
      </div>
    );
  const rowActions = (s: Row) => {
    const open = s.status === "pending";
    if (open && parseStrategy(s.strategy)) {
      // Strategic suggestions say what each button does, in words (CA-4).
      return (
        <div className="flex flex-wrap gap-1">
          {(() => {
            const t = linkTarget(s.link);
            if (!t) return null;
            return (
              <Button size="sm" variant="ghost" asChild>
                <Link to={t.to} search={t.search}>
                  <IconText icon={ArrowRight}>Abrir</IconText>
                </Link>
              </Button>
            );
          })()}
          {canAcceptStrategy(me?.roles ?? [], s.strategy) ? (
            <Button
              size="sm"
              onClick={() => (executeKind(s) ? setExecuting(s) : act(s.id, "approve"))}
            >
              Aceptar
            </Button>
          ) : (
            <span className="self-center text-meta">{ONLY_LEADER_ACCEPTS}</span>
          )}
          <Button size="sm" variant="outline" onClick={() => act(s.id, "snooze")}>
            Más tarde
          </Button>
          <Button size="sm" variant="ghost" onClick={() => act(s.id, "dismiss")}>
            Descartar
          </Button>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap gap-1">
        {(() => {
          const t = linkTarget(s.link);
          if (!t) return null;
          return (
            <Button size="sm" variant="ghost" asChild>
              <Link to={t.to} search={t.search}>
                <IconText icon={ArrowRight}>Abrir</IconText>
              </Link>
            </Button>
          );
        })()}
        {open && (
          <Button size="sm" variant="ghost" onClick={() => act(s.id, "approve")}>
            <IconText icon={Check}>
              {parseStrategy(s.strategy)
                ? "Aceptar"
                : actionTool(s.action)
                  ? "Aprobar y hacer"
                  : "Hecha"}
            </IconText>
          </Button>
        )}
        {open && (
          <Button size="sm" variant="ghost" onClick={() => act(s.id, "snooze")}>
            <IconText icon={Clock}>{parseStrategy(s.strategy) ? "Más tarde" : "+3 días"}</IconText>
          </Button>
        )}
        {open && (
          <Button size="sm" variant="ghost" onClick={() => act(s.id, "dismiss")}>
            <IconText icon={Ban}>Descartar</IconText>
          </Button>
        )}
      </div>
    );
  };
  const strategyBlock = (s: Row) => {
    const m = parseStrategy(s.strategy);
    return m ? (
      <>
        <StrategyBadge m={m} />
        <StrategyEvidence m={m} />
        {s.status === "pending" && (
          <Input
            className="mt-2 max-w-sm"
            maxLength={500}
            value={reasons[s.id] ?? ""}
            onChange={(e) => setReasons((r) => ({ ...r, [s.id]: e.target.value }))}
            placeholder="Motivo (opcional)"
            aria-label="Motivo de tu decisión (opcional)"
          />
        )}
      </>
    ) : null;
  };
  const statusText = (s: Row) => (
    <>
      {STATUS_LABEL[s.status] ?? s.status}
      {s.status === "snoozed" && s.snoozed_until && (
        <span className="block text-xs text-muted-foreground">
          hasta{" "}
          {new Date(s.snoozed_until).toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "short",
          })}
        </span>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      {executing && (
        <ExecuteDialog
          key={executing.id}
          s={executing}
          open
          onOpenChange={(o) => !o && setExecuting(null)}
          reason={reasons[executing.id]}
        />
      )}
      <p className="text-sm text-muted-foreground">
        {leader
          ? "Todas las sugerencias de la empresa, con su responsable y estado."
          : "Tus sugerencias y las que aún no tienen responsable. Owner y Sales Leader ven las de todo el equipo."}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            ["Pendientes", summary.pending, "pending", "all"],
            ["Urgentes", summary.urgent, "pending", "all"],
            ["Sin responsable", summary.unassigned, "open", "none"],
            ["Pospuestas", summary.snoozed, "snoozed", "all"],
            [`Vencidas (+7 días)`, summary.overdue, "pending", "all"],
          ] as const
        ).map(([label, n, st, ow]) => (
          <button
            key={label}
            onClick={() => {
              setStatus(st);
              setOwner(ow);
              setPrio(label === "Urgentes" ? "1" : "all");
            }}
            className="min-w-0 rounded-2xl border bg-card p-4 text-left hover:border-signal shadow-soft"
          >
            <p className="eyebrow break-words">{label}</p>
            <p
              className={`mt-1 font-display text-3xl ${n && (label === "Urgentes" || label.startsWith("Vencidas") || label === "Sin responsable") ? "text-signal" : ""}`}
            >
              {n}
            </p>
          </button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        Últimos 30 días:{" "}
        <button
          className="underline-offset-2 hover:underline"
          onClick={() => {
            setStatus("approved");
            setOwner("all");
            setPrio("all");
          }}
        >
          {closedLabels(closed).done}
        </button>{" "}
        ·{" "}
        <button
          className="underline-offset-2 hover:underline"
          onClick={() => {
            setStatus("resolved");
            setOwner("all");
            setPrio("all");
          }}
        >
          {closedLabels(closed).solved}
        </button>{" "}
        ·{" "}
        <button
          className="underline-offset-2 hover:underline"
          onClick={() => {
            setStatus("dismissed");
            setOwner("all");
            setPrio("all");
          }}
        >
          {closedLabels(closed).dismissed}
        </button>
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className="min-w-[9.5rem] flex-1 sm:flex-none"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          aria-label="Responsable"
        >
          <option value="all">Todos los responsables</option>
          <option value="none">Sin responsable</option>
          {data?.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          className="min-w-[9.5rem] flex-1 sm:flex-none"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Estado"
        >
          <option value="open">Abiertas</option>
          <option value="pending">Pendientes</option>
          <option value="snoozed">Pospuestas</option>
          <option value="closed">Cerradas (30 días)</option>
          <option value="approved">Hechas (30 días)</option>
          <option value="resolved">Resueltas solas (30 días)</option>
          <option value="dismissed">Descartadas (30 días)</option>
        </NativeSelect>
        <NativeSelect
          className="min-w-[9.5rem] flex-1 sm:flex-none"
          value={prio}
          onChange={(e) => setPrio(e.target.value)}
          aria-label="Prioridad"
        >
          <option value="all">Todas las prioridades</option>
          <option value="1">Urgente</option>
          <option value="2">Importante</option>
          <option value="3">Cuando puedas</option>
        </NativeSelect>
        <Button
          variant={grouped ? "default" : "outline"}
          size="sm"
          onClick={() => setGrouped((g) => !g)}
        >
          Por persona
        </Button>
      </div>

      {grouped && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {groups.length === 0 && (
            <p className="text-sm text-muted-foreground">Nadie tiene sugerencias abiertas.</p>
          )}
          {groups.map((g) => (
            <button
              key={g.owner ?? "none"}
              onClick={() => {
                setOwner(g.owner ?? "none");
                setStatus("open");
                setPrio("all");
              }}
              className="rounded-2xl border bg-card p-4 text-left hover:border-signal shadow-soft"
            >
              <p className="font-medium">{name(g.owner)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {g.pending} pendientes ·{" "}
                <span className={g.urgent ? "text-signal" : ""}>{g.urgent} urgentes</span> ·{" "}
                {g.overdue} vencidas · {g.snoozed} pospuestas
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Phones: one card per suggestion; the table from md. */}
      <div className="rounded-2xl border bg-card md:hidden shadow-soft">
        {rows.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No hay sugerencias con estos filtros.
          </p>
        )}
        <div className="divide-y divide-hairline">
          {rows.map((s) => {
            const overdue = isOverdue(s);
            return (
              <div key={s.id} className="space-y-3 px-5 py-4 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-xs uppercase">
                  <span className={s.priority === 1 ? "text-signal" : "text-muted-foreground"}>
                    {PRIO[s.priority]}
                  </span>
                  <span className={overdue ? "text-signal" : "text-muted-foreground"}>
                    · {ageDays(s)} d{overdue ? " · vencida" : ""}
                  </span>
                </div>
                <div className="min-w-0 break-words">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.body}</p>
                  {strategyBlock(s)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0 [&_select]:w-full">
                    <p className="eyebrow mb-1">Responsable</p>
                    {ownerCell(s)}
                  </div>
                  <div className="min-w-0">
                    <p className="eyebrow mb-1">Estado</p>
                    {statusText(s)}
                  </div>
                </div>
                {withOutcome && (
                  <div className="min-w-0">
                    <p className="eyebrow mb-1">Resultado</p>
                    {outcomeCell(s, "default")}
                  </div>
                )}
                {rowActions(s)}
              </div>
            );
          })}
        </div>
      </div>

      <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block shadow-soft">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left">
            <tr>
              {[
                "Prioridad",
                "Sugerencia",
                "Responsable",
                "Estado",
                ...(withOutcome ? ["Resultado"] : []),
                "Antigüedad",
                "",
              ].map((h) => (
                <th key={h} className="eyebrow px-3 py-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={withOutcome ? 7 : 6}
                  className="px-3 py-8 text-center text-muted-foreground"
                >
                  No hay sugerencias con estos filtros.
                </td>
              </tr>
            )}
            {rows.map((s) => {
              const overdue = isOverdue(s);
              return (
                <tr key={s.id} className="border-b align-top last:border-0">
                  <td
                    className={`px-3 py-2 font-mono text-xs uppercase ${s.priority === 1 ? "text-signal" : "text-muted-foreground"}`}
                  >
                    {PRIO[s.priority]}
                  </td>
                  <td className="max-w-md px-3 py-2">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-xs text-muted-foreground">{s.body}</p>
                    {strategyBlock(s)}
                  </td>
                  <td className="px-3 py-2">{ownerCell(s)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{statusText(s)}</td>
                  {withOutcome && (
                    <td className="min-w-[15rem] px-3 py-2">{outcomeCell(s, "sm")}</td>
                  )}
                  <td
                    className={`whitespace-nowrap px-3 py-2 font-mono text-xs ${overdue ? "text-signal" : "text-muted-foreground"}`}
                  >
                    {ageDays(s)} d{overdue ? " · vencida" : ""}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{rowActions(s)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
