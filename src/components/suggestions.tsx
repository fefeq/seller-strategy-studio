import { useEffect, useState } from "react";
import { storageGet, storageSet } from "@/lib/safe-storage";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { useAgent } from "@/components/agent";
import { refreshSuggestions } from "@/lib/agent.functions";
import type { SuggestionRow } from "@/lib/decision-queue";
import { linkTarget, resolvePlan } from "@/lib/proactive/resolve";
import { errorText } from "@/lib/errors";
import { parseStrategy, strategyHeading } from "@/lib/strategy-suggestions";
import { Textarea } from "@/components/ui/textarea";
import {
  OUTCOMES,
  draftEdited,
  readOutcomes,
  readVariant,
  saveOutcomes,
  saveVariant,
  tierLabel,
  toggleOutcome,
  type CausalChain,
  type OutcomeLog,
} from "@/lib/daily-queue";

// Suggestions the user opened with «Resolver» and that have not been re-checked yet (per tab, per org).
const resolvingKey = (orgId: string) => `gtm-resolving-${orgId}`;
function readResolving(orgId: string): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(resolvingKey(orgId)) ?? "[]");
  } catch {
    return [];
  }
}
function markResolving(orgId: string, id: string) {
  try {
    sessionStorage.setItem(
      resolvingKey(orgId),
      JSON.stringify([...new Set([...readResolving(orgId), id])]),
    );
  } catch {
    /* storage off: the next check closes it as solved */
  }
}
function clearResolving(orgId: string) {
  try {
    sessionStorage.removeItem(resolvingKey(orgId));
  } catch {
    /* nothing to clear */
  }
}

/** Re-runs the detectors now; what the user resolved and no longer applies closes as done. */
export function useRecheckSuggestions() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const refresh = useServerFn(refreshSuggestions);
  const qc = useQueryClient();
  return () => {
    if (!orgId) return;
    const touched = readResolving(orgId);
    refresh({ data: { touched } })
      .then(() => {
        clearResolving(orgId);
        qc.invalidateQueries({ queryKey: ["suggestions"] });
      })
      .catch((e) => toast.error(`No pude revisar las sugerencias: ${errorText(e)}`));
  };
}

/** Runs the (database-only) detectors when the app opens, so the queue is fresh. The app shell calls it. */
export function useDetectOnOpen() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const refresh = useServerFn(refreshSuggestions);
  const qc = useQueryClient();
  // Re-run the (database-only) detectors once per org when the app opens, and right away when the user
  // comes back after a «Resolver».
  useEffect(() => {
    if (!orgId) return;
    const k = `gtm-detect-${orgId}`;
    const touched = readResolving(orgId);
    // NK-0161: blocked or full storage never takes the app down.
    const last = Number(storageGet("session", k) ?? 0);
    if (!touched.length && Date.now() - last < 5 * 60_000) return;
    storageSet("session", k, String(Date.now()));
    refresh({ data: { touched } })
      .then(() => {
        if (touched.length) clearResolving(orgId);
        qc.invalidateQueries({ queryKey: ["suggestions"] });
      })
      .catch((e) =>
        console.warn(
          "[suggestions] background recheck failed",
          e instanceof Error ? e.name : "unknown",
        ),
      );
  }, [orgId, refresh, qc]);
}

type S = SuggestionRow;

/** «Resolver con el agente»: go to the exact record and open the agent beside it with the problem already set out. */
export function useResolve() {
  const { data: me } = useMe();
  const { open } = useAgent();
  const navigate = useNavigate();
  const recheck = useRecheckSuggestions();
  return (s: S) => {
    const plan = resolvePlan(s);
    const orgId = me?.currentOrg?.org_id;
    if (orgId) markResolving(orgId, s.id);
    open({
      prompt: plan.prompt,
      fresh: true,
      docked: true,
      side: plan.side,
      mode: "chat",
      personaId: null,
      workflowId: null,
      onClose: recheck,
    });
    const to = linkTarget(plan.to);
    if (to) navigate({ to: to.to, search: to.search });
  };
}

/** Priority dot: red urgent, amber important, grey when you can. */
export const PRIORITY_DOT: Record<number, string> = {
  1: "bg-state-alarm",
  2: "bg-state-watch",
  3: "bg-ink-faint",
};

/** Short age of a suggestion for a list row: «ahora», «5 h», «3 d», «2 sem», «4 meses». */
export function ageLabel(iso: string, now: Date = new Date()): string {
  const h = Math.floor((now.getTime() - new Date(iso).getTime()) / 3_600_000);
  if (!Number.isFinite(h) || h < 1) return "ahora";
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d < 14) return `${d} d`;
  if (d < 60) return `${Math.floor(d / 7)} sem`;
  const m = Math.floor(d / 30);
  return m === 1 ? "1 mes" : `${m} meses`;
}

/** The account or deal a suggestion points at, read from its link ("/accounts/<id>", "/deals?deal=<id>"). */
export function recordRef(link: string | null): { table: "accounts" | "deals"; id: string } | null {
  const t = linkTarget(link);
  if (!t) return null;
  const acc = /^\/accounts\/([^/]+)$/.exec(t.to);
  if (acc?.[1] && acc[1] !== "assignment") return { table: "accounts", id: acc[1] };
  if (t.to === "/deals" && t.search.deal) return { table: "deals", id: t.search.deal };
  return null;
}

const AREA: Record<string, string> = {
  accounts: "Cuentas",
  deals: "Pipeline",
  leads: "Leads",
  strategy: "Estrategia",
  metrics: "Métricas",
  onboarding: "Puesta en marcha",
  products: "Productos",
  abm: "ABM",
};
/** Where a suggestion lives when there is no named record: the strategy element or the screen of its link. */
export function areaLabel(s: Pick<S, "link" | "strategy">): string | null {
  const m = parseStrategy(s.strategy);
  if (m) return strategyHeading(m);
  const seg = linkTarget(s.link)?.to.split("/")[1];
  return (seg && AREA[seg]) || null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Account name per suggestion id (a deal shows its account, else its own name). One read per table, member RLS. */
export function useRecordNames(items: S[]) {
  const refs = items
    .map((s) => ({ s: s.id, r: recordRef(s.link) }))
    .filter((x): x is { s: string; r: NonNullable<ReturnType<typeof recordRef>> } =>
      Boolean(x.r && UUID.test(x.r.id)),
    );
  const accIds = [...new Set(refs.filter((x) => x.r.table === "accounts").map((x) => x.r.id))];
  const dealIds = [...new Set(refs.filter((x) => x.r.table === "deals").map((x) => x.r.id))];
  const { data } = useQuery({
    queryKey: ["suggestion-records", accIds.sort().join(","), dealIds.sort().join(",")],
    enabled: refs.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const names = new Map<string, string>();
      const [acc, deals] = await Promise.all([
        accIds.length
          ? supabase.from("accounts").select("id,name").in("id", accIds)
          : Promise.resolve({ data: [] as { id: string; name: string }[] }),
        dealIds.length
          ? supabase.from("deals").select("id,name,accounts(name)").in("id", dealIds)
          : Promise.resolve({ data: [] as { id: string; name: string; accounts: null }[] }),
      ]);
      for (const a of acc.data ?? []) names.set(`accounts:${a.id}`, a.name);
      for (const d of (deals.data ?? []) as {
        id: string;
        name: string;
        accounts: { name: string } | null;
      }[])
        names.set(`deals:${d.id}`, d.accounts?.name || d.name);
      return names;
    },
  });
  return (s: S) => {
    const r = recordRef(s.link);
    return (r && data?.get(`${r.table}:${r.id}`)) || areaLabel(s);
  };
}

/**
 * V2: the short human draft, editable in place. Nothing is sent from here («Nada sale sin tu permiso»); an edit is
 * kept as a local variant so the style can be learned, and says so discreetly.
 */
export function DraftBox({ id, draft }: { id: string; draft: string }) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const [value, setValue] = useState(draft);
  // The saved variant is read after hydration, so server and client render the same first frame.
  useEffect(() => {
    if (!orgId) return;
    const saved = readVariant(orgId, id);
    if (saved) setValue(saved);
  }, [orgId, id]);
  const edited = draftEdited(draft, value);
  return (
    <div className="mt-5">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={`draft-${id}`} className="text-sm font-medium">
          Borrador
        </label>
        <span className="text-xs text-ink-mid" aria-live="polite">
          {edited
            ? "Editado · aprendiendo tu estilo y registrando variante"
            : "Nada sale sin tu permiso"}
        </span>
      </div>
      <Textarea
        id={`draft-${id}`}
        value={value}
        rows={7}
        maxLength={4000}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (orgId && edited) saveVariant(orgId, id, value);
        }}
        className="min-h-40 text-sm"
      />
    </div>
  );
}

/** V2: «Capturar resultado (1 clic)». A chip records the outcome in local memory; the same chip again clears it. */
export function OutcomeCapture({ id }: { id: string }) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const [log, setLog] = useState<OutcomeLog>({});
  useEffect(() => {
    if (orgId) setLog(readOutcomes(orgId));
  }, [orgId]);
  const current = log[id]?.outcome;
  function pick(outcome: (typeof OUTCOMES)[number]["id"]) {
    if (!orgId) return;
    const edited = readVariant(orgId, id) !== null;
    const next = toggleOutcome(readOutcomes(orgId), id, outcome, edited);
    saveOutcomes(orgId, next);
    setLog(next);
  }
  return (
    <div className="mt-5" role="group" aria-labelledby={`capture-${id}`}>
      <p id={`capture-${id}`} className="text-sm font-medium">
        Capturar resultado <span className="font-normal text-ink-mid">(1 clic)</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {OUTCOMES.map((o) => {
          const on = current === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => pick(o.id)}
              className={`min-h-9 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink text-ink-reverse" : "border-hairline text-ink-mid hover:text-ink"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-ink-mid" aria-live="polite">
        {current
          ? `Guardado: ${OUTCOMES.find((o) => o.id === current)?.label}. Solo en este dispositivo.`
          : "Se guarda al momento, sin formularios."}
      </p>
    </div>
  );
}

/** V2 causal chain, discreet: the tier badge and the hypothesis this action validates. Nothing when absent. */
export function CausalBadges({ c, className = "" }: { c: CausalChain | null; className?: string }) {
  if (!c || (!c.tier && !c.hypothesis)) return null;
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-2 text-xs ${className}`}>
      {c.tier && (
        <span className="shrink-0 rounded-full border border-hairline px-2 py-0.5 font-medium text-ink">
          {tierLabel(c.tier)}
        </span>
      )}
      {c.hypothesis && (
        <span className="min-w-0 break-words text-ink-mid">
          <span className="font-medium text-ink">Hipótesis:</span> {c.hypothesis}
        </span>
      )}
    </div>
  );
}
