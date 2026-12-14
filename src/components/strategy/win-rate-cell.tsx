// The «Win rate obj. %» cell of the segments editor, with its origin and the market reference (F-012, D6).
import { useEffect, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dotted, WinRateOptions, WinRateReferenceLine } from "@/components/win-rate-reference";
import type { Actuals } from "@/lib/pipeline-real";
import { sourceText, type FieldSource } from "@/lib/provenance";
import { hasOwnWinRate, type WinRateBenchmark } from "@/lib/win-rate-benchmark";

export function WinRateCell({
  value,
  mark,
  real,
  error,
  noteId,
  onBlur,
  onPick,
}: {
  value: number | null;
  mark: FieldSource | undefined;
  /** The segment's closed deals; undefined while unknown, so nothing appears to then disappear. */
  real: Actuals | undefined;
  error: string | undefined;
  /**
   * Set in the table (from md): the origin and the reference line are not in the cell but in a note row under the
   * segment, with this id (null when there is nothing to say). Left out on the phone card, which shows them inline.
   */
  noteId?: string | null;
  onBlur: (input: HTMLInputElement) => void;
  /** Resolves to false when it could not be saved. */
  onPick: (b: WinRateBenchmark) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // After a pick the trigger is gone, so the focus goes to the field once it shows the figure.
  const picked = useRef(false);
  useEffect(() => {
    if (!picked.current || value == null) return;
    picked.current = false;
    setOpen(false);
    input.current?.focus();
  }, [value]);

  async function pick(b: WinRateBenchmark) {
    if (saving) return;
    setSaving(true);
    picked.current = true;
    if (!(await onPick(b))) {
      picked.current = false;
      setOpen(false);
    }
    setSaving(false);
  }

  const origin = value == null ? null : sourceText(mark);
  return (
    <>
      {/* Keyed by the saved value: a figure picked in the popover (or in the other layout) must show here too. */}
      <Input
        key={String(value)}
        ref={input}
        type="text"
        inputMode="decimal"
        aria-invalid={!!error}
        title={error}
        aria-describedby={noteId ?? undefined}
        defaultValue={value ?? ""}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={(e) => onBlur(e.currentTarget)}
      />
      {error && <p className="mt-1 text-xs text-destructive md:hidden">{error}</p>}
      {noteId === undefined && origin && (
        <p className="text-meta mt-1 max-w-56">
          <Dotted parts={origin.split(" · ")} />
        </p>
      )}
      {noteId === undefined && real && hasOwnWinRate(real) && (
        <WinRateReferenceLine className="mt-1 max-w-56" />
      )}
      {real && !hasOwnWinRate(real) && value == null && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="link" size="sm" className="h-11 min-w-11 px-0 md:h-9">
              <IconText icon={BookOpen}>Ver referencia</IconText>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            side="bottom"
            align="start"
            aria-label="Referencia de mercado"
            className="w-80 max-w-[calc(100vw-2rem)] rounded-[20px] p-5"
          >
            <p className="section-title mb-2">Referencia de mercado</p>
            <WinRateOptions disabled={saving} onPick={(b) => void pick(b)} />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
