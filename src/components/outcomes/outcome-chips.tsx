// specs/sugerencia-resultado (F-024), DESIGN P24: «Marcar resultado». A radiogroup of four pills; one click saves
// through record_suggestion_outcome, with a «Deshacer» notice (P5). Shared by «¿Cómo salió?» (Para mí) and the
// Resultado column of Equipo.
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { OUTCOMES, readVariant, type Outcome } from "@/lib/daily-queue";
import { errorText } from "@/lib/errors";
import { outcomeLabel, toOutcome, type OutcomeRow } from "@/lib/suggestion-outcomes";
import {
  currentOutcomeRow,
  outcomeErrorText,
  recordOutcome,
  sameMark,
} from "@/lib/suggestion-outcomes-data";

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
          ? "grid min-w-[15rem] grid-cols-2 gap-1.5 md:gap-2"
          : "grid grid-cols-2 gap-1.5 md:flex md:flex-nowrap md:gap-2"
      }
    >
      {OUTCOMES.map((o) => (
        <ToggleGroupItem
          key={o.id}
          value={o.id}
          // Varo V3: px-3 below md, and a long label may take two lines instead of overflowing. V4: from md the Check
          // keeps its place while off, so the chips line up from row to row.
          className={`h-auto min-h-11 px-3 text-center leading-tight data-[state=on]:text-accent-text max-md:data-[state=off]:[&_svg]:hidden md:whitespace-nowrap md:data-[state=off]:[&_svg]:invisible ${size === "sm" ? "md:h-9 md:min-h-9" : "md:h-11 md:px-4"}`}
        >
          <IconText icon={Check}>{o.label}</IconText>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * Optimistic marks: the chip lights at once and stays lit until a read brings a different stored value (Varo V2: a
 * refetch that still has the old value never turns it off); it goes back on error (E5). The notice offers «Deshacer»
 * for the same 5 s as the queue (P5); an old «Deshacer» only applies to the very mark it made: same outcome, author and
 * time (T15, review C4). An error has its own notice, so it never inherits the «Deshacer» of the last one (C2).
 */
export function useMarkOutcome() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  /** id → what the person chose and the stored value it was chosen over. */
  const [over, setOver] = useState<Map<string, { value: Outcome | null; base: Outcome | null }>>(
    new Map(),
  );
  const busy = useRef(new Set<string>());
  const put = (id: string, e?: { value: Outcome | null; base: Outcome | null }) =>
    setOver((m) => {
      const n = new Map(m);
      if (e) n.set(id, e);
      else n.delete(id);
      return n;
    });

  async function write(id: string, next: Outcome | null, base: Outcome | null, undoing = false) {
    busy.current.add(id);
    put(id, { value: next, base });
    try {
      const edited = orgId ? readVariant(orgId, id) !== null : false;
      const saved = await recordOutcome(supabase, id, next, edited);
      if (undoing) toast("Deshecho", { id: `outcome:${id}` });
      else
        toast(next ? `Guardado: ${outcomeLabel(next)}` : "Resultado quitado", {
          id: `outcome:${id}`,
          duration: UNDO_MS,
          action: { label: "Deshacer", onClick: () => void undo(id, saved, base) },
        });
      void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
    } catch (e) {
      put(id);
      toast.dismiss(`outcome:${id}`);
      toast.error(await outcomeErrorText(supabase, id, e), { id: `outcome-error:${id}` });
      void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
    } finally {
      busy.current.delete(id);
    }
  }

  async function undo(id: string, made: OutcomeRow, prev: Outcome | null) {
    let now: OutcomeRow | null;
    try {
      now = await currentOutcomeRow(supabase, id);
    } catch (e) {
      toast.error(errorText(e), { id: `outcome-error:${id}` });
      return;
    }
    if (!sameMark(now, made)) {
      toast("Ya cambió en otra pestaña o la marcó otra persona: no deshice nada.", {
        id: `outcome:${id}`,
      });
      void qc.invalidateQueries({ queryKey: OUTCOMES_KEY });
      return;
    }
    await write(id, prev, toOutcome(made.outcome), true);
  }

  const valueOf = (id: string, stored: Outcome | null) => {
    const e = over.get(id);
    return e && stored === e.base ? e.value : stored;
  };
  return {
    /** What the chip shows: the person's choice until a read brings another stored value. */
    valueOf,
    mark: (id: string, next: Outcome | null, stored: Outcome | null) => {
      const shown = valueOf(id, stored);
      if (next === shown || busy.current.has(id)) return;
      void write(id, next, stored);
    },
  };
}
