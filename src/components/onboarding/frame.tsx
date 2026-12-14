import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { IllustrationBox } from "@/components/illustrations";
import { STEP_IDS, type Step } from "@/lib/onboarding";
import { STEP_LABELS, stepMeta } from "@/components/onboarding/step-labels";
import { cn } from "@/lib/utils";

/**
 * DESIGN P20: the bar of 7 segments, 6 px pills (indigo done and current, `paper-sunk` the rest, `hairline-firm` in dark). Each segment is a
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
                  // V3: in dark mode `paper-sunk` vanishes on the page; a pending segment is `hairline-firm` there.
                  n <= at
                    ? "bg-accent-brand"
                    : "bg-paper-sunk group-enabled:group-hover:bg-hairline-firm dark:bg-hairline-firm",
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

/** The 640 px column of «Lo básico»: every step keeps its bar, meta, piece and title on this axis (V2). */
const COLUMN = "mx-auto w-full max-w-[640px]";

export type FrameOptions = {
  /** V7: the line under the h1, as the `lede` of a question in «Lo básico». */
  lede?: ReactNode;
  /** V2: a side column that starts at the height of the piece (from xl; under the content below). */
  aside?: ReactNode;
};

/**
 * The frame of the Puesta en marcha (specs/ui-amigable capa 5): eyebrow, the step bar and the meta line in the 640 px
 * column, then the step. «Lo básico» (`narrow`) draws its own meta, piece and question; steps 2–7 get «Paso N de 7»,
 * the piece, their h1 and lede on the same axis, and their content centred below. Other ways of doing it and «Seguir
 * después» live at the foot, never above the question (V1, P20). Moving to another step puts the focus on its h1 (R7).
 */
export function OnboardingFrame({
  bar,
  narrow,
  step,
  title,
  lede,
  aside,
  focusTitle = false,
  children,
}: FrameOptions & {
  bar: ReactNode;
  narrow?: boolean;
  step: Step;
  /** Steps 2–7: the page h1. Omitted on «Lo básico», whose question is the h1. */
  title?: string;
  /** True once the person moved from the step they entered on: then each new step focuses its h1. */
  focusTitle?: boolean;
  children: ReactNode;
}) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) h1.current?.focus({ preventScroll: true });
    // Only when the step changes (or the frame mounts on a new step).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const head = !narrow && (
    <>
      <StepPiece />
      {title && (
        <div className="mt-6">
          <h1
            ref={h1}
            tabIndex={-1}
            className="page-title text-balance break-words outline-none [overflow-wrap:anywhere]"
          >
            {title}
          </h1>
          {lede && <p className="lede mt-2">{lede}</p>}
        </div>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-5 md:px-10 md:py-10">
      <div data-onboarding-column className={cn(COLUMN, "space-y-3")}>
        <p className="eyebrow">Puesta en marcha</p>
        {bar}
        {!narrow && <p className="text-meta">{stepMeta(step)}</p>}
      </div>
      {narrow ? (
        <div data-onboarding-column className={cn(COLUMN, "mt-3")}>
          {children}
        </div>
      ) : aside ? (
        <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,640px)_minmax(0,1fr)] xl:gap-x-10">
          <div
            data-onboarding-column
            className={cn(COLUMN, "xl:col-start-2 xl:row-start-1 xl:max-w-none")}
          >
            {head}
            <div className="mt-6">{children}</div>
          </div>
          <div
            className={cn(COLUMN, "mt-10 xl:col-start-3 xl:row-start-1 xl:mt-0 xl:max-w-[18rem]")}
          >
            {aside}
          </div>
        </div>
      ) : (
        <>
          <div data-onboarding-column className={cn(COLUMN, "mt-6")}>
            {head}
          </div>
          <div className="mx-auto mt-6 max-w-5xl">{children}</div>
        </>
      )}
      <div
        data-onboarding-column
        className={cn(
          COLUMN,
          "mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4",
        )}
      >
        <Link to="/onboarding/completar" className={FOOT_LINK}>
          Prefiero otra forma
        </Link>
        <Link to="/home" className={FOOT_LINK}>
          Seguir después
        </Link>
      </div>
    </div>
  );
}

const FOOT_LINK =
  "inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium text-ink-mid underline-offset-4 hover:text-ink hover:underline md:min-h-0";
