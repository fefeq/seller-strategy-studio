import { IconText } from "@/components/icon-text";
import { Plus } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { validatedUser } from "@/lib/session";
import { SESSION_CHECK_FAILED } from "@/lib/session-check";
import { useCurrency } from "@/hooks/use-me";
import { Empty, HealthDot } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { firstOpenStage, stageLabel } from "@/lib/stages";
import { useStages } from "@/components/stage-settings";
import { errorText } from "@/lib/errors";
import { DealSourceField } from "@/components/deal-source-field";

export function CallsTab({
  accountId,
  list,
  onChange,
}: {
  accountId: string;
  list: Tables<"calls">[];
  onChange: () => void;
}) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [next, setNext] = useState("");
  async function add() {
    const { error } = await supabase
      .from("calls")
      .insert({ account_id: accountId, title, summary, next_steps: next });
    if (error) return toast.error(errorText(error));
    setTitle("");
    setSummary("");
    setNext("");
    onChange();
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <div className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
        <h3 className="text-2xl">Registrar llamada</h3>
        <Input placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea
          placeholder="Qué se dijo"
          rows={5}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <Textarea
          placeholder="Próximos pasos"
          rows={3}
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <Button disabled={!title} onClick={add}>
          Guardar
        </Button>
      </div>
      <div className="space-y-3">
        {list.length === 0 && (
          <Empty>Sin llamadas registradas. Registra la primera con el formulario.</Empty>
        )}
        {list.map((c) => (
          <div key={c.id} className="rounded-2xl border bg-card p-4 text-sm shadow-soft">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{c.title}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {c.occurred_at ? new Date(c.occurred_at).toLocaleDateString("es-ES") : ""}
              </span>
            </div>
            {c.summary && <p className="mt-2 whitespace-pre-wrap break-words">{c.summary}</p>}
            {c.next_steps && <p className="mt-2 text-signal">→ {c.next_steps}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DealsTab({
  accountId,
  list,
  onChange,
}: {
  accountId: string;
  list: Tables<"deals">[];
  onChange: () => void;
}) {
  const { stages } = useStages();
  const { money: eur } = useCurrency();
  const [source, setSource] = useState<string | null>(null);
  async function add() {
    const user = await validatedUser();
    if (!user) return toast.error(SESSION_CHECK_FAILED);
    const { error } = await supabase.from("deals").insert({
      account_id: accountId,
      name: "Nuevo deal",
      stage: firstOpenStage(stages).key,
      owner_id: user.id,
      source, // explicit: null is «Sin origen» and the database default never picks one
    });
    if (error) return toast.error(errorText(error));
    setSource(null);
    onChange();
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow">Fuente</span>
        <div className="min-w-0 flex-1 sm:max-w-56">
          <DealSourceField aria-label="Fuente" value={source} onChange={setSource} />
        </div>
        <Button size="sm" onClick={add}>
          <IconText icon={Plus}>Nuevo deal</IconText>
        </Button>
      </div>
      {list.length === 0 && <Empty>Esta cuenta no tiene deals. Crea uno con «Nuevo deal».</Empty>}
      {list.map((d) => (
        <Link
          key={d.id}
          to="/deals"
          search={{ deal: d.id }}
          className="flex flex-col items-start gap-2 rounded-2xl border bg-card p-4 text-sm hover:border-signal sm:flex-row sm:items-center sm:justify-between shadow-soft"
        >
          <span className="min-w-0 break-words font-medium">{d.name}</span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:shrink-0">
            <span>{stageLabel(d.stage, stages)}</span>
            <span className="font-mono">{eur(Number(d.amount ?? 0))}</span>
            <HealthDot value={d.health} />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** On < lg the editor sits below the list: bring it into view when a new item is selected. */
