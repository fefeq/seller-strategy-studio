import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconText } from "@/components/icon-text";
import { cn } from "@/lib/utils";

export type Direction = "forward" | "back" | "none";

/**
 * DESIGN §9 motion: the next question enters from the right in 200 ms and Atrás from the left. Every class is behind
 * `motion-safe:`, so with «reducir movimiento» the change is instant and nothing moves (CA5).
 */
const ENTER: Record<Direction, string> = {
  forward:
    "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-8 motion-safe:duration-200",
  back: "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-8 motion-safe:duration-200",
  none: "",
};

/**
 * One question of P20: the question as the page's only h1 in `display`, a `lede`, the field or the options, Continuar as
 * the primary on the right and Atrás ghost on the left (never on the first). When it arrives from another question the
 * focus goes to its h1, so a screen reader hears the new question first (diseno.md, accesibilidad).
 */
export function QuestionStep({
  title,
  lede,
  direction,
  focusTitle,
  children,
  onBack,
  onContinue,
  continueLabel = "Continuar",
  continueDisabled = false,
  after,
}: {
  title: string;
  lede?: ReactNode;
  direction: Direction;
  /** Move the focus to the h1 on mount: true for every question reached from another, false on entering the page. */
  focusTitle: boolean;
  children?: ReactNode;
  onBack?: () => void;
  /** Without it there is no Continuar (the maturity moves on by itself). */
  onContinue?: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  /** Under the buttons: the ✓ lines of what is already answered, the reading card. */
  after?: ReactNode;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) h1.current?.focus({ preventScroll: true });
    // Only when this question mounts: the parent remounts it per question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      data-question
      aria-labelledby="question-title"
      className={cn("space-y-6", ENTER[direction])}
    >
      <div>
        <h1
          id="question-title"
          ref={h1}
          tabIndex={-1}
          className="display text-balance break-words outline-none [overflow-wrap:anywhere]"
        >
          {title}
        </h1>
        {lede && <div className="lede mt-2">{lede}</div>}
      </div>
      {children}
      {(onBack || onContinue) && (
        <div className="flex items-center justify-between gap-3">
          {onBack ? (
            <Button variant="ghost" onClick={onBack}>
              <IconText icon={ArrowLeft}>Atrás</IconText>
            </Button>
          ) : (
            <span />
          )}
          {onContinue && (
            // V6: the primary carries no icon; Atrás keeps its arrow on the left.
            <Button disabled={continueDisabled} onClick={onContinue}>
              {continueLabel}
            </Button>
          )}
        </div>
      )}
      {after}
    </section>
  );
}
