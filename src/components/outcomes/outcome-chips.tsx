// specs/sugerencia-resultado (F-024), DESIGN P24: «Marcar resultado». A radiogroup of four pills; one click saves
// through record_suggestion_outcome, with a «Deshacer» notice (P5). Shared by «¿Cómo salió?» (Para mí) and the
// Resultado column of Equipo.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { OUTCOMES, readVariant, type Outcome } from "@/lib/daily-queue";
import { errorText } from "@/lib/errors";
import { outcomeLabel, toOutcome } from "@/lib/suggestion-outcomes";
import { currentOutcome, outcomeErrorText, recordOutcome } from "@/lib/suggestion-outcomes-data";

/** The same window as the queue's undo (UNDO_SECONDS in use-queue-decisions.ts), without importing the queue. */
const UNDO_MS = 5_000;

/** Every outcome query lives under this key, so one invalidation refreshes the block, Equipo and Métricas. */
export const OUTCOMES_KEY = ["suggestions", "outcomes"] as const;

export function OutcomeChips({
  value,
  onChange,
  label,
  size = "default",
  disabled,
}: {
  value: Outcome | null;
  onChange: (next: Outcome | null) => void;
  /** «Resultado de: {título}» (accessibility of diseno.md). */
  label: string;
  /** `sm` (36 px from md) only inside the Equipo table; 44 px everywhere else. */
  size?: "default" | "sm";
  disabled?: boolean;
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value ?? ""}
      // The lit chip again gives "" → no outcome (undo by touch).
      onValueChange={(v) => onChange(toOutcome(v))}
      aria-label={label}
      disabled={disabled}
      className={
        size === "sm"
          ? "grid min-w-[15rem] grid-cols-2 gap-2"
          : "grid grid-cols-2 gap-2 md:flex md:flex-nowrap"
      }
    >
      {OUTCOMES.map((o) => (
        <ToggleGroupItem
          key={o.id}
          value={o.id}
          className={`min-h-11 whitespace-nowrap data-[state=on]:text-accent-text ${size === "sm" ? "md:h-9 md:min-h-9" : "px-4 md:h-11"}`}
        >
          {value === o.id ? <IconText icon={Check}>{o.label}</IconText> : o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * Optimistic marks: the chip lights at once, goes back on error (E5) and the notice offers «Deshacer» for the same
 * 5 s as the queue (P5). An old «Deshacer» only applies while the stored value is still the one it set (T15).
 */
export function useMarkOutcome() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const [over, setOver] = useState<Map<string, Outcome | null>>(new Map());
  const put = (id: string, v: Outcome | null | undefined) =>
    setOver((m) => {
      const n = new Map(m);
      if (v === undefined) n.delete(id);
      else n.set(id, v);
      return n;
    });

  async function write(id: string, next: Outcome | null, prev: Outcome | null, undoing = false) {
    put(id, next);
    try {
      const edited = orgId ? readVariant(orgId, id) !== null : false;
      await recordOutcome(supabase, id, next, edited);
      await qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
      put(id, undefined);
      if (undoing) toast("Deshecho", { id: `outcome:${id}` });
      else
        toast(next ? `Guardado: ${outcomeLabel(next)}` : "Resultado quitado", {
          id: `outcome:${id}`,
          duration: UNDO_MS,
          action: { label: "Deshacer", onClick: () => void undo(id, next, prev) },
        });
    } catch (e) {
      put(id, undefined);
      toast.error(await outcomeErrorText(supabase, id, e), { id: `outcome:${id}` });
      void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
    }
  }

  async function undo(id: string, expected: Outcome | null, prev: Outcome | null) {
    let now: Outcome | null;
    try {
      now = await currentOutcome(supabase, id);
    } catch (e) {
      toast.error(errorText(e));
      return;
    }
    if (now !== expected) {
      toast("Ya cambió en otra pestaña o la marcó otra persona: no deshice nada.", {
        id: `outcome:${id}`,
      });
      void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
      return;
    }
    await write(id, prev, expected, true);
  }

  return {
    /** What the chip shows: the optimistic value while it saves, else what the database says. */
    valueOf: (id: string, stored: Outcome | null) => (over.has(id) ? over.get(id)! : stored),
    saving: (id: string) => over.has(id),
    mark: (id: string, next: Outcome | null, stored: Outcome | null) => {
      if (next === stored || over.has(id)) return;
      void write(id, next, stored);
    },
  };
}
