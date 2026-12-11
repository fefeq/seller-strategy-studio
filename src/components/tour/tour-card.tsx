// The coachmark itself (DESIGN.md §8 P15; specs/recorrido-guiado/diseno.md «Visual»): a popover anchored on the real
// action. A press outside does nothing (D11); only Saltar, Esc, No mostrar más and Terminar close it.
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverArrow, PopoverContent } from "@/components/ui/popover";
import type { TourVariant } from "@/lib/tour";

export function TourCard({
  anchor,
  title,
  body,
  place,
  n,
  total,
  bottomClearance,
  isLast,
  onNext,
  onBack,
  onSkip,
  onDismiss,
}: {
  anchor: Element;
  title: string;
  body: string;
  place: TourVariant["place"];
  n: number;
  total: number;
  /** Room to keep under the card, so it never covers the bottom bar of the phone. */
  bottomClearance: number;
  isLast: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onDismiss: () => Promise<void>;
}) {
  const titleId = useId();
  const bodyId = useId();
  const next = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  const [saving, setSaving] = useState(false);
  // Inside the card (the modal popover hides the rest of the page from readers), and filled a moment after it
  // appears: a live region born with its text is often not read.
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setAnnounced(`Paso ${n} de ${total}: ${title}`), 100);
    return () => clearTimeout(t);
  }, [n, total, title]);

  return (
    <Popover open modal>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent
        data-tour-card
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        side={place.side}
        align={place.align}
        sideOffset={12}
        collisionPadding={{ top: 16, left: 16, right: 16, bottom: bottomClearance }}
        className="w-[calc(100vw-2rem)] p-4 motion-reduce:data-[state=open]:animate-none md:w-80 dark:border-hairline-firm"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          next.current?.focus();
        }}
        // The host gives the focus back to the page; a change of step must not move it anywhere.
        onCloseAutoFocus={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          onSkip();
        }}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="head min-w-0">
            {title}
          </h2>
          <Button variant="ghost" size="sm" className="-mr-2 -mt-1 text-ink-mid" onClick={onSkip}>
            Saltar
          </Button>
        </div>
        <p id={bodyId} className="mt-1 text-sm text-ink-mid">
          {body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-meta tabular-nums text-ink-faint">
            {n} de {total}
          </span>
          <div className="flex gap-2">
            {n > 1 && (
              <Button variant="ghost" className="h-11 md:h-9" onClick={onBack}>
                Atrás
              </Button>
            )}
            <Button ref={next} className="h-11 md:h-9" onClick={onNext}>
              {isLast ? "Terminar" : "Siguiente"}
            </Button>
          </div>
        </div>
        <div className="mt-3 border-t border-hairline pt-2">
          <Button
            variant="ghost"
            size="sm"
            className="px-0 text-ink-faint underline underline-offset-4"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void onDismiss().finally(() => setSaving(false));
            }}
          >
            No mostrar más
          </Button>
        </div>
        <p aria-live="polite" className="sr-only">
          {announced}
        </p>
        <PopoverArrow width={12} height={6} className="fill-popover" />
      </PopoverContent>
    </Popover>
  );
}
