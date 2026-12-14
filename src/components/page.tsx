import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { FlowStrip } from "@/components/flow-strip";
import { IllustrationBox, type IllustrationName } from "@/components/illustrations";
import { IconText } from "@/components/icon-text";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorText } from "@/lib/errors";
import { useRetry } from "@/hooks/use-retry";
import { cn } from "@/lib/utils";

export function Page({
  eyebrow,
  title,
  titleAside,
  lede,
  actions,
  actionsClassName,
  children,
}: {
  eyebrow?: string;
  title: string;
  titleAside?: ReactNode;
  /** P1 revisado: the conclusion, right under an h1 that only names the place. No data, no lede. */
  lede?: ReactNode;
  actions?: ReactNode;
  actionsClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-5 md:px-10 md:py-10">
      <FlowStrip className="mb-5 max-md:hidden" />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="page-title mt-1 max-w-[48ch] text-balance break-words [overflow-wrap:anywhere]">
            {titleAside ? (
              <span className="inline-flex items-center gap-3">
                {titleAside}
                <span>{title}</span>
              </span>
            ) : (
              title
            )}
          </h1>
          {lede != null && <p className="lede mt-1 text-ink-mid">{lede}</p>}
        </div>
        <div className={cn("flex flex-wrap gap-2", actionsClassName)}>{actions}</div>
      </div>
      {children}
      {/* specs/ui-amigable D19: on a phone the screen opens on its title and data; the strip goes underneath. */}
      <FlowStrip className="mt-8 border-t border-hairline pt-4 md:hidden" />
    </div>
  );
}

/**
 * Empty state. With only `children` it stays the quiet one-line note every screen already uses.
 * Optional: `title` (the clear message), `icon` (discreet, always paired with text through IconText),
 * and `action` / `secondaryAction` (the primary and secondary buttons the caller renders).
 * `illustration` (specs/ui-amigable, P3 revisado): only for the main empty state of the six screens of DESIGN §9:
 * the piece in its `vacio` format, centred over a `head` title, one line of what to do and the action. Never for an
 * empty filter, a secondary block, an error or «sin permiso».
 */
export function Empty({
  children,
  title,
  icon,
  illustration,
  action,
  secondaryAction,
}: {
  children?: ReactNode;
  title?: ReactNode;
  icon?: LucideIcon;
  illustration?: IllustrationName;
  action?: ReactNode;
  secondaryAction?: ReactNode;
}) {
  if (illustration) {
    return (
      <div className="flex flex-col items-center px-5 py-10 text-center text-sm">
        <IllustrationBox name={illustration} format="vacio" className="h-40 w-60 max-w-full" />
        {title != null && <p className="head mt-6 text-foreground">{title}</p>}
        {children != null && <div className="measure-body mt-1 text-ink-mid">{children}</div>}
        {(action || secondaryAction) && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {action}
            {secondaryAction}
          </div>
        )}
      </div>
    );
  }
  if (!title && !icon && !action && !secondaryAction) {
    return <div className="border-t border-hairline py-8 text-sm text-ink-mid">{children}</div>;
  }
  // The icon goes with the title; without a title it goes with the message.
  const heading = title ?? (icon ? children : undefined);
  const body = title != null ? children : icon ? undefined : children;
  return (
    <div className="rounded-2xl border border-dashed border-hairline-firm px-5 py-8 text-sm">
      {heading != null && (
        <p className="font-medium text-foreground">
          {icon ? (
            <IconText icon={icon} className="[&>svg]:text-ink-faint">
              {heading}
            </IconText>
          ) : (
            heading
          )}
        </p>
      )}
      {body != null && (
        <div className={`measure-body text-ink-mid ${heading != null ? "mt-1" : ""}`}>{body}</div>
      )}
      {(action || secondaryAction) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

const SKELETON_ROWS = { list: 4, cards: 3, table: 5, line: 1 } as const;
/** Skeleton rows keep the radii of DESIGN §6: a card is 20, a row is 16, a line is a pill. */
const SKELETON_ROW = {
  list: "h-10 w-full rounded-xl",
  cards: "h-24 w-full rounded-2xl",
  table: "h-10 w-full rounded-xl",
  line: "h-4 w-56 rounded-full",
} as const;
/** specs/ui-amigable D9 (F-020): after this long without an answer the block says so and offers «Reintentar». */
export const SLOW_AFTER_MS = 8000;

/**
 * Loading and error of a screen block (SDD-20261106-ux-core-screens-pattern, U-1). Takes what useQuery gives:
 * while the first answer has not arrived it shows a skeleton (never the content, so no empty text and no number);
 * an error shows errorText() and «Reintentar»; children are drawn only with data. A load still running after 8 s
 * keeps the skeleton and adds «Está tardando más de lo normal» with an outline «Reintentar» (D9).
 */
export function ScreenState({
  isPending,
  error,
  refetch,
  skeleton = "list",
  pending,
  forbidden,
  children,
}: {
  /** «Sin permiso»: the sentence saying which role can do it. Wins over loading and error. */
  forbidden?: string;
  isPending: boolean;
  error: unknown;
  refetch: () => unknown;
  skeleton?: keyof typeof SKELETON_ROWS;
  /** A skeleton with the shape of the block itself, when the plain rows would make it jump. */
  pending?: ReactNode;
  children: ReactNode;
}) {
  const slow = useSlow(isPending && !error && !forbidden);
  const { retrying, retry } = useRetry(refetch);
  // React Query puts a query with no data back to pending while it refetches: the retried error stays on screen.
  const [retried, setRetried] = useState<unknown>(null);
  const shown = error ?? (retrying ? retried : null);
  const retryButton = (
    <Button
      size="sm"
      variant="outline"
      disabled={retrying}
      onClick={() => {
        setRetried(error);
        retry();
      }}
    >
      {retrying ? "Reintentando…" : "Reintentar"}
    </Button>
  );
  if (forbidden) {
    return (
      <div role="note" className="space-y-1 border-t border-hairline py-8 text-sm text-ink-mid">
        <p className="eyebrow">Sin permiso</p>
        <p>{forbidden}</p>
      </div>
    );
  }
  if (shown) {
    return (
      <div role="alert" className="space-y-3 border-t border-hairline py-8 text-sm text-ink-mid">
        <p>{errorText(shown)}</p>
        {retryButton}
      </div>
    );
  }
  if (isPending) {
    const rows = SKELETON_ROWS[skeleton];
    return (
      <>
        {/* Outside the busy region and polite, so assistive tech announces it (D10). */}
        <div aria-live="polite" className={pending ? "empty:absolute" : undefined}>
          {slow && (
            <div className="flex flex-wrap items-center gap-3 pt-4 text-sm text-ink-mid">
              <p>Está tardando más de lo normal</p>
              {retryButton}
            </div>
          )}
        </div>
        <div
          role="status"
          aria-busy="true"
          data-skeleton={skeleton}
          className={pending ? undefined : "space-y-3 py-4"}
        >
          <span className="sr-only">Cargando…</span>
          {pending ??
            Array.from({ length: rows }, (_, i) => (
              <Skeleton key={i} data-skeleton-row className={SKELETON_ROW[skeleton]} />
            ))}
        </div>
      </>
    );
  }
  return <>{children}</>;
}

/** True once `active` has stayed true for SLOW_AFTER_MS; restarts every time it turns true again. */
function useSlow(active: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!active) return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [active]);
  return active && slow;
}

// Salud: un punto del color de estado y la palabra. Rojo, ámbar y verde solo significan estado.
const TONE: Record<string, { dot: string; text: string }> = {
  green: { dot: "bg-state-ok", text: "text-ink-mid" },
  yellow: { dot: "bg-state-watch", text: "text-state-watch" },
  red: { dot: "bg-state-alarm", text: "text-state-alarm" },
};
export function HealthDot({ value }: { value?: string | null }) {
  const label = value === "red" ? "En riesgo" : value === "yellow" ? "Atención" : "Sano";
  const tone = TONE[value ?? "green"] ?? TONE.green;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone.text}`}>
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${tone.dot}`} />
      {label}
    </span>
  );
}

const KPI_SIZE = {
  hero: { box: "rounded-2xl border bg-card p-5 shadow-soft", value: "metric mt-1" },
  normal: {
    box: "min-w-0 rounded-2xl border bg-card p-4 shadow-soft",
    value: "metric mt-1 break-words",
  },
  compact: {
    box: "min-w-0 rounded-2xl border bg-card px-4 py-3 shadow-soft",
    value: "metric-s mt-1 break-words",
  },
  inline: { box: "", value: "metric-s mt-1" },
} as const;

/**
 * The one figure card (SDD-20261031-ux-legibility-contrast). `size` keeps the density each screen had:
 * `hero` (Inicio, Pipeline), `normal` (Métricas, finanzas, self-service), `compact` (Leads, presupuesto),
 * `inline` (no card, inside a panel). `tone` colors the figure: `alarm` (red) for risk, `signal` (indigo)
 * only for a selected or actionable figure; `hintTone` colors the hint the same way.
 */
export function Kpi({
  label,
  value,
  hint,
  size = "normal",
  tone,
  hintTone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  size?: keyof typeof KPI_SIZE;
  tone?: "signal" | "alarm";
  hintTone?: "signal" | "alarm";
}) {
  const k = KPI_SIZE[size];
  const valueColor = tone === "alarm" ? "text-state-alarm" : tone === "signal" ? "text-signal" : "";
  const hintColor =
    hintTone === "signal"
      ? "text-signal"
      : hintTone === "alarm"
        ? "text-state-alarm"
        : "text-muted-foreground";
  return (
    <div className={k.box}>
      <p className="eyebrow">{label}</p>
      <p className={`${k.value} ${valueColor}`}>{value}</p>
      {hint != null && hint !== "" && <p className={`mt-1 text-xs ${hintColor}`}>{hint}</p>}
    </div>
  );
}

/** The one titled panel; `action` is the optional link or button at the end of the title row. */
export function Panel({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="section-title min-w-0">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}
