// specs/bucle-visible D9, CA8, diseno.md P4 (E11, E12): a quiet line under the title of a strategy block that was changed
// from a suggestion: «Cambiado el 15 dic por la revisión con IA · ver antes/después». It opens «Antes | Después» (the same
// component as the queue), who applied it and when, and «Deshacer» only within the 24 h the server accepts; after that,
// «Ya no se puede deshacer: edítalo en este bloque». Only who may apply changes to this block sees it (E13).
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { StrategyDiff } from "@/components/strategy-diff";
import { undoStrategyChange } from "@/lib/strategy.functions";
import { errorText } from "@/lib/errors";
import {
  canApplyChange,
  matchesOrigin,
  undoWindow,
  type ChangeTable,
} from "@/lib/strategy-execute";
import { parseStrategy } from "@/lib/strategy-suggestions";
import {
  markLine,
  moreChanges,
  NO_UNDO,
  originText,
  shortDateTimeLocal,
} from "@/lib/strategy-weekly";

export type MarkChange = {
  id: string;
  suggestion_id: string;
  element: string;
  op: string;
  target_table: string | null;
  target_id: string | null;
  values: Record<string, unknown>;
  base: Record<string, unknown>;
  status: string;
  applied_at: string | null;
  undo_until: string | null;
  decided_by: string | null;
  review: boolean;
};

const SHOWN = 1;

export function StrategyChangeMark({ table }: { table: ChangeTable }) {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const orgId = me?.currentOrg?.org_id;
  const myId = me?.user?.id;
  const roles = me?.roles ?? [];
  const may = canApplyChange(roles, table);
  const undo = useServerFn(undoStrategyChange);
  const { data: rows = [], isError } = useQuery({
    queryKey: ["strategy-changes", "mark", orgId, table],
    enabled: !!orgId && may,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("strategy_changes")
        .select(
          "id,suggestion_id,element,op,target_table,target_id,values,base,status,applied_at,undo_until,decided_by",
        )
        .eq("org_id", orgId!)
        .eq("target_table", table)
        .eq("status", "applied")
        .order("applied_at", { ascending: false, nullsFirst: false })
        .limit(10);
      if (error) throw error;
      const found = (data ?? []) as unknown as Omit<MarkChange, "review">[];
      if (!found.length) return [];
      const origins = await supabase
        .from("suggestions")
        .select("id,status,strategy,dedupe_key")
        .eq("org_id", orgId!)
        .in(
          "id",
          found.map((c) => c.suggestion_id),
        );
      if (origins.error) throw origins.error;
      const people = [...new Set(found.map((c) => c.decided_by).filter((x): x is string => !!x))];
      const names = new Map<string, string>();
      if (people.length) {
        const { data: p } = await supabase.from("profiles").select("id,full_name").in("id", people);
        for (const r of p ?? []) if (r.full_name) names.set(r.id, r.full_name);
      }
      // D25: only what its suggestion proposed is shown as a change of the agent.
      const out: (MarkChange & { who: string | null })[] = [];
      for (const c of found) {
        const s = origins.data?.find((o) => o.id === c.suggestion_id);
        if (!s || s.status !== "approved" || !matchesOrigin(c, parseStrategy(s.strategy))) continue;
        // R10: a row without a readable date has no «Cambiado el …».
        if (!c.applied_at || !Number.isFinite(Date.parse(c.applied_at))) continue;
        out.push({
          ...c,
          review: String(s.dedupe_key ?? "").includes(":review:"),
          who: c.decided_by ? (names.get(c.decided_by) ?? null) : null,
        });
      }
      return out;
    },
  });
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!may || isError || !rows.length) return null;
  const last = rows[0]!;
  const line = markLine(last);
  if (!line) return null;
  const shown = all ? rows : rows.slice(0, SHOWN);
  const now = new Date();

  async function run(id: string) {
    setBusy(id);
    try {
      const r = await undo({ data: { id } });
      (r.ok ? toast.success : toast.error)(r.message);
      qc.invalidateQueries({ queryKey: ["strategy-changes"] });
      qc.invalidateQueries({ queryKey: ["strategy"] });
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mb-4">
      <p className="text-meta">
        {line} ·{" "}
        <button
          type="button"
          aria-expanded={open}
          className="underline underline-offset-4"
          onClick={() => setOpen((v) => !v)}
        >
          ver antes/después
        </button>
      </p>
      {open && (
        <div className="mt-2 space-y-4 rounded-md bg-paper-sunk p-4">
          {shown.map((c) => {
            const w = undoWindow(c, now);
            return (
              <div key={c.id}>
                <StrategyDiff
                  table={table}
                  op={c.op}
                  values={c.values}
                  before={c.base}
                  after="Después"
                />
                <p className="mt-3 text-meta">
                  Aplicado por{" "}
                  {c.decided_by && c.decided_by === myId ? "ti" : (c.who ?? "tu equipo")}
                  {c.applied_at ? ` el ${shortDateTimeLocal(c.applied_at)}` : ""} ·{" "}
                  {originText(c.review)}
                </p>
                {w === "open" ? (
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === c.id}
                      onClick={() => run(c.id)}
                    >
                      Deshacer
                    </Button>
                    {c.undo_until && (
                      <span className="text-meta">
                        Puedes deshacerlo hasta el {shortDateTimeLocal(c.undo_until)}.
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-meta">{NO_UNDO}</p>
                )}
              </div>
            );
          })}
          {rows.length > SHOWN && !all && (
            <button
              type="button"
              className="text-sm underline underline-offset-4"
              onClick={() => setAll(true)}
            >
              {moreChanges(rows.length - SHOWN)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
