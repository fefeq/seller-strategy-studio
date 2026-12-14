import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { IllustrationBox } from "@/components/illustrations";
import { STEP_IDS, type Step } from "@/lib/onboarding";
import { STEP_LABELS, stepMeta } from "@/components/onboarding/step-labels";
import { cn } from "@/lib/utils";

/**
 * DESIGN P20: the bar of 7 segments, 6 px pills (indigo done and current, `paper-sunk` the rest). Each segment is a
 * button named «N. Paso»; only the reachable ones open (`canOpen`, decided by the route), and going there is the route's
 * `goTo` (F-007 asks before leaving a finished reading behind). The hit area is 44 px tall in a phone, 24 from md.
 */
export function StepBar({
  step,
  disabled,
  onOpen,
}: {
  step: Step;
  disabled: (id: Step) => boolean;
  onOpen: (id: Step) => void;
}) {
  const at = STEP_IDS.indexOf(step);
  return (
    <nav aria-label="Pasos de la puesta en marcha">
      <ol className="flex gap-1.5">
        {STEP_IDS.map((id, n) => (
          <li key={id} className="min-w-0 flex-1">
            <button
              type="button"
              disabled={disabled(id)}
              aria-current={id === step ? "step" : undefined}
              title={STEP_LABELS[id]}
              onClick={() => onOpen(id)}
              className={cn(
                "group flex h-11 w-full items-center rounded-full disabled:cursor-not-allowed md:h-6",
                id === step && "font-semibold",
              )}
            >
              <span className="sr-only">
                {n + 1}. {STEP_LABELS[id]}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1.5 w-full rounded-full transition-colors",
                  n <= at
                    ? "bg-accent-brand"
                    : "bg-paper-sunk group-enabled:group-hover:bg-hairline-firm",
                )}
              />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The header piece of every step (DESIGN §9): `guia` as a band on `guide-soft`, 96 px in a phone and 120 from md. */
export function StepPiece() {
  return (
    <div data-onboarding-piece>
      <IllustrationBox name="guia" format="banda" className="h-24 md:h-[120px]" />
    </div>
  );
}

/**
 * The frame of the Puesta en marcha (specs/ui-amigable capa 5): eyebrow and «Seguir después» (to Inicio: everything is
 * already saved), the two views, the step bar, and then the step. «Lo básico» (`narrow`) is a 640 px column that draws
 * its own meta line, piece and question; steps 2–7 get «Paso N de 7», the piece and their title here, content unchanged.
 */
export function OnboardingFrame({
  bar,
  views,
  narrow,
  step,
  title,
  children,
}: {
  bar: ReactNode;
  views?: ReactNode;
  narrow?: boolean;
  step: Step;
  /** Steps 2–7: the page h1. Omitted on «Lo básico», whose question is the h1. */
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-5 md:px-10 md:py-10">
      <div className={cn(narrow ? "mx-auto max-w-[640px]" : "max-w-3xl", "space-y-4")}>
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">Puesta en marcha</p>
          <Link
            to="/home"
            className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium text-ink-mid underline-offset-4 hover:text-ink hover:underline md:min-h-0"
          >
            Seguir después
          </Link>
        </div>
        {views}
        {bar}
        {!narrow && (
          <>
            <p className="text-meta">{stepMeta(step)}</p>
            <StepPiece />
            {title && (
              <h1 className="page-title max-w-[48ch] text-balance break-words [overflow-wrap:anywhere]">
                {title}
              </h1>
            )}
          </>
        )}
      </div>
      <div className={cn(narrow ? "mx-auto mt-4 max-w-[640px]" : "mt-8")}>{children}</div>
    </div>
  );
}
