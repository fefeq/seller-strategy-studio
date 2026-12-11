// Executing a strategic suggestion (SDD-20261027 F3): the editable form that turns an accepted «prueba» into an experiment (CA-35) or
// an «acción comercial» into a task (CA-36), and the 24 h undo of applied changes (CA-34). Pending changes are decided in the queue.
// Nothing is saved until the person confirms. «tú», no icons.
import { X } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { Field, Pick } from "@/components/fields";
import { DateField } from "@/components/date-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { decideSuggestion } from "@/lib/agent.functions";
import { undoStrategyChange } from "@/lib/strategy.functions";
import { errorText } from "@/lib/errors";
import {
  canApplyChange,
  experimentDraft,
  experimentDraftIssues,
  matchesOrigin,
  taskDraft,
  undoWindow,
  type ChangeTable,
} from "@/lib/strategy-execute";
import { parseStrategy, ELEMENT_LABEL } from "@/lib/strategy-suggestions";
import { fieldLabel, shownValue } from "@/lib/strategy-labels";
import { shortDateTimeLocal } from "@/lib/strategy-weekly";

/** What decideSuggestionCore answers when the suggestion is no longer pending; it must match the server literal. */
const ALREADY_DECIDED = "Ya estaba gestionada";
type Sug = { id: string; title: string; body: string | null; strategy: unknown };
/** Which accepted suggestions open a form first (CA-35, CA-36); the rest are decided directly. */
export const executeKind = (s: Pick<Sug, "strategy">): "experiment" | "task" | null => {
  const m = parseStrategy(s.strategy);
  return m?.action_type === "experiment"
    ? "experiment"
    : m?.action_type === "commercial_action"
      ? "task"
      : null;
};

export function ExecuteDialog({
  s,
  open,
  onOpenChange,
  reason,
}: {
  s: Sug;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  reason?: string;
}) {
  const decide = useServerFn(decideSuggestion);
  const qc = useQueryClient();
  const { data: me } = useMe();
  const kind = executeKind(s);
  const m = parseStrategy(s.strategy);
  const now = new Date();
  const [exp, setExp] = useState(() =>
    experimentDraft({ title: s.title, body: s.body, strategy: m ?? { evidence: [] } }, now),
  );
  const [task, setTask] = useState(() =>
    taskDraft(
      { title: s.title, body: s.body, strategy: m ?? { evidence: [] } },
      me?.user.id ?? "",
      now,
    ),
  );
  const [busy, setBusy] = useState(false);
  const { data: team = [] } = useQuery({
    queryKey: ["strategy-team", me?.currentOrg?.org_id],
    enabled: open && kind === "task" && !!me?.currentOrg?.org_id,
    queryFn: async () => {
      const { data: ms } = await supabase
        .from("org_members")
        .select("user_id")
        .eq("org_id", me!.currentOrg!.org_id);
      const ids = (ms ?? []).map((x) => x.user_id);
      const { data: ps } = ids.length
        ? await supabase.from("profiles").select("id,full_name").in("id", ids)
        : { data: [] };
      return (ps ?? []).map((p) => ({ id: p.id, name: p.full_name || "Sin nombre" }));
    },
  });
  if (!kind) return null;
  const issues =
    kind === "experiment" ? experimentDraftIssues(exp) : task.title.trim() ? [] : ["el título"];
  async function save() {
    setBusy(true);
    try {
      const r = await decide({
        data: {
          id: s.id,
          decision: "approve",
          ...(reason?.trim() ? { reason: reason.trim() } : {}),
          execute:
            kind === "experiment"
              ? { kind: "experiment", draft: exp }
              : { kind: "task", draft: task },
        },
      });
      // The server answers «Ya estaba gestionada» (no error, nothing created) when someone else decided first (NK-0040).
      if (r.message === ALREADY_DECIDED)
        toast(
          `${ALREADY_DECIDED}: otra persona decidió esta sugerencia antes que tú. No he creado nada; la lista ya está al día.`,
        );
      else
        toast.success(
          kind === "experiment"
            ? "Experimento creado como idea, enlazado a la sugerencia."
            : "Tarea creada, enlazada a la sugerencia.",
        );
      onOpenChange(false);
      qc.invalidateQueries();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {kind === "experiment" ? "Crear el experimento" : "Crear la tarea"}
          </DialogTitle>
          <DialogDescription>
            Está rellenado desde la sugerencia. Edítalo y confirma: hasta entonces no se guarda
            nada.
          </DialogDescription>
        </DialogHeader>
        {kind === "experiment" ? (
          <div className="space-y-3">
            <Field label="Título">
              <Input
                value={exp.title}
                maxLength={200}
                onChange={(e) => setExp({ ...exp, title: e.target.value })}
              />
            </Field>
            <Field label="Hipótesis">
              <Textarea
                rows={3}
                value={exp.hypothesis}
                onChange={(e) => setExp({ ...exp, hypothesis: e.target.value })}
              />
            </Field>
            <Field label="Métrica">
              <Input
                value={exp.metric}
                placeholder="Ej.: tasa de respuesta"
                onChange={(e) => setExp({ ...exp, metric: e.target.value })}
              />
            </Field>
            <Field label="Fecha de revisión">
              <DateField
                value={exp.review_on}
                onChange={(iso) => setExp({ ...exp, review_on: iso ?? "" })}
              />
            </Field>
          </div>
        ) : (
          <div className="space-y-3">
            <Field label="Tarea">
              <Input
                value={task.title}
                maxLength={200}
                onChange={(e) => setTask({ ...task, title: e.target.value })}
              />
            </Field>
            <Field label="Responsable">
              <Pick
                value={task.owner_id}
                options={Object.fromEntries(
                  (team.length ? team : [{ id: task.owner_id, name: "Yo" }]).map((t) => [
                    t.id,
                    t.name,
                  ]),
                )}
                onChange={(v) => setTask({ ...task, owner_id: v })}
              />
            </Field>
            <Field label="Fecha">
              <DateField
                value={task.due_date}
                onChange={(iso) => setTask({ ...task, due_date: iso ?? "" })}
              />
            </Field>
          </div>
        )}
        {issues.length > 0 && (
          <p className="text-sm text-muted-foreground">Falta {issues.join(", ")}.</p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            <IconText icon={X}>Cancelar</IconText>
          </Button>
          <Button disabled={busy || issues.length > 0} onClick={save}>
            {kind === "experiment" ? "Aceptar y crear experimento" : "Aceptar y crear tarea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type Change = {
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
};

/**
 * What was applied in the last 24 hours, to undo (CA-34, S18). Pending proposals are items of the queue; this block
 * lives outside the list and outside the count, and only for who may apply them (D19).
 */
export function AppliedChanges() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const orgId = me?.currentOrg?.org_id;
  const roles = me?.roles ?? [];
  const undo = useServerFn(undoStrategyChange);
  const { data: rows = [] } = useQuery({
    queryKey: ["strategy-changes", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("strategy_changes")
        .select(
          "id,suggestion_id,element,op,target_table,target_id,values,base,status,applied_at,undo_until",
        )
        .eq("org_id", orgId!)
        .eq("status", "applied")
        .gte("undo_until", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      const found = (data ?? []) as unknown as Change[];
      if (!found.length) return [];
      // D25: only what the server would accept to undo is offered.
      const origins = await supabase
        .from("suggestions")
        .select("id,status,strategy")
        .eq("org_id", orgId!)
        .in(
          "id",
          found.map((c) => c.suggestion_id),
        );
      if (origins.error) throw origins.error;
      const now = new Date();
      return found.filter((c) => {
        const s = origins.data?.find((o) => o.id === c.suggestion_id);
        return (
          s?.status === "approved" &&
          matchesOrigin(c, parseStrategy(s.strategy)) &&
          undoWindow(c, now) === "open"
        );
      });
    },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const mine = rows.filter((c) => canApplyChange(roles, c.target_table as ChangeTable | null));
  if (!mine.length) return null;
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
    <section className="mt-8">
      <h2 className="mb-3 text-xl">Cambios de estrategia aplicados</h2>
      <p className="mb-3 max-w-2xl text-sm text-muted-foreground">
        Puedes deshacerlos durante 24 horas.
      </p>
      <ul className="divide-y divide-hairline border-y border-hairline">
        {mine.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words text-sm">
              <span className="text-muted-foreground">
                {ELEMENT_LABEL[c.element as keyof typeof ELEMENT_LABEL] ?? c.element}
                {c.op === "manual" ? " · hecho a mano" : " · "}
              </span>
              {c.op !== "manual" &&
                Object.keys(c.values)
                  .map(
                    (k) =>
                      `${c.target_table ? fieldLabel(c.target_table as ChangeTable, k) : k}: ${c.op === "update" ? `${shownValue(c.base[k])} → ` : ""}${shownValue(c.values[k])}`,
                  )
                  .join(" · ")}
              {c.undo_until && (
                <span className="block text-meta">
                  Puedes deshacerlo hasta el {shortDateTimeLocal(c.undo_until)}.
                </span>
              )}
            </span>
            <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => run(c.id)}>
              Deshacer
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
