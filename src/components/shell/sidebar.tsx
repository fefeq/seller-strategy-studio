// specs/ui-amigable capa 2 (diseno.md §1 and «Capa 2 · Barra», DESIGN P7): the B sidebar, extracted from the shell.
// «Pregúntale a Nokko ⌘J» on top, then Tu día · Vender · Tu estrategia · Ajustes with 28 px area circles; the active
// item is a white pill with the soft shadow, 600 and a filled circle. Same content in the desktop bar, the rail (circles
// with a tooltip) and the mobile drawer. shadcn's ui/sidebar.tsx is not adopted (S5). Presentational: the shell passes
// the data, so it is tested without a router or a database.
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { IconText } from "@/components/icon-text";
import { Illustration } from "@/components/illustrations";
import { Isotipo, Lockup } from "@/components/brand";
import { useRetry } from "@/hooks/use-retry";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AGENT_ICON,
  NAV_GROUPS,
  NAV_ICONS,
  groupOpen,
  isActive,
  visibleItems,
  type NavGroup,
  type NavGroupKey,
  type NavItem,
} from "@/lib/nav";
import type { OnboardingProgress } from "@/lib/onboarding";

/** Literal classes per area so Tailwind sees them: soft circle at rest, filled circle when active (DESIGN §4). */
const AREA: Record<NavGroup["area"], { soft: string; solid: string }> = {
  1: { soft: "bg-area-1-soft text-area-1", solid: "bg-area-1 text-ink-reverse" },
  2: { soft: "bg-area-2-soft text-area-2", solid: "bg-area-2 text-ink-reverse" },
  3: { soft: "bg-area-3-soft text-area-3", solid: "bg-area-3 text-ink-reverse" },
  4: { soft: "bg-area-4-soft text-area-4", solid: "bg-area-4 text-ink-reverse" },
};

export type SidebarState = "loading" | "error" | "no-org" | "ready";

export type SidebarProps = {
  /** full: desktop bar · rail: folded desktop bar · drawer: mobile sheet. */
  mode: "full" | "rail" | "drawer";
  path: string;
  state: SidebarState;
  /** Returning a promise keeps «Reintentando…» until it settles. */
  onRetry: () => unknown;
  leader: boolean;
  advanced: boolean;
  openGroups: Partial<Record<NavGroupKey, boolean>>;
  onToggleGroup: (key: NavGroupKey, open: boolean) => void;
  onAsk: () => void;
  pendingDecisions: number;
  setup: OnboardingProgress | null;
  /** Company switcher, under the brand (full and drawer). */
  orgSwitcher?: ReactNode;
  /** The person's menu at the foot (full and drawer). */
  footer?: ReactNode;
  /** Rail only: open the full bar again. */
  onExpand?: () => void;
};

const linkClass =
  "flex min-h-11 w-full items-center gap-2 rounded-full border py-1.5 pl-[7px] pr-3 text-base transition-colors md:min-h-10 md:text-sm";
const askClass =
  "flex min-h-11 w-full items-center gap-2 rounded-full border border-hairline bg-paper-raised py-1.5 pl-[7px] pr-2 text-left text-base font-semibold text-ink shadow-soft transition-colors hover:border-hairline-firm md:min-h-10 md:text-sm";
const railItem =
  "relative flex size-10 items-center justify-center rounded-full transition-colors [&_[data-icon-circle]+span]:sr-only";
// V1: the hairline border keeps the active pill visible in the dark theme, where the shadow does not show.
const active = "border-hairline bg-paper-raised font-semibold text-ink shadow-soft";
const rest = "border-transparent text-ink-mid hover:bg-paper-sunk hover:text-ink";
/** V2 (DESIGN §5): a list that scrolls inside a fixed frame fades its last 24 px into paper while there is more below. */
const fade =
  "data-[scroll-fade=true]:[mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]";
/** V4: the count is capped at 99+ everywhere. */
const count = (n: number) => (n > 99 ? "99+" : String(n));

/** Watches a scrolling element and says whether there is content below the visible part. */
function useScrollFade<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const el = ref.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    check();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    return () => ro?.disconnect();
  }, [check]);
  return { ref, onScroll: check, "data-scroll-fade": more ? "true" : "false" } as const;
}

export function Sidebar(props: SidebarProps) {
  const { retrying, retry } = useRetry(props.onRetry);
  // While retrying, the person goes back to loading: the menu keeps its error and the busy button.
  const state = retrying && props.state === "loading" ? "error" : props.state;
  const shown = { ...props, state, onRetry: retry, retrying };
  return props.mode === "rail" ? <Rail {...shown} /> : <Full {...shown} />;
}

function Full(p: SidebarProps & { retrying: boolean }) {
  const groups = shownGroups(p);
  const scroll = useScrollFade<HTMLDivElement>();
  return (
    <>
      {p.mode === "full" && (
        <div className="px-5 pb-4 pt-6">
          <Lockup />
        </div>
      )}
      {p.orgSwitcher && (
        <div className={p.mode === "drawer" ? "pt-2" : undefined}>{p.orgSwitcher}</div>
      )}
      {p.state === "ready" && (
        <div className="px-3 pb-1 pt-2">
          <button type="button" data-tour="agent" onClick={p.onAsk} className={askClass}>
            <IconText icon={AGENT_ICON} circle="sm" circleClassName={AREA[1].soft}>
              Pregúntale a Nokko
            </IconText>
            <kbd className="ml-auto hidden rounded bg-paper-sunk px-1.5 py-0.5 text-xs font-medium text-ink-mid md:inline">
              ⌘J
            </kbd>
          </button>
        </div>
      )}
      {/* One scroll for the groups and the setup card, so the card never covers the list (the person menu stays fixed). */}
      <div {...scroll} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${fade}`}>
        <nav className="px-3 py-2" aria-label="Secciones">
          {p.state === "loading" && <FullSkeleton />}
          {p.state === "error" && <MenuError onRetry={p.onRetry} retrying={p.retrying} />}
          {groups.map(({ g, items, open }) => (
            <div key={g.key} className="mt-4 first:mt-1">
              {g.collapsible ? (
                <button
                  type="button"
                  onClick={() => p.onToggleGroup(g.key, !open)}
                  aria-expanded={open}
                  className="flex min-h-11 w-full items-center rounded-full px-2 text-ink-faint hover:text-ink md:min-h-8"
                >
                  <IconText
                    icon={open ? ChevronDown : ChevronRight}
                    className="eyebrow w-full flex-row-reverse justify-between font-semibold"
                  >
                    {g.title}
                  </IconText>
                </button>
              ) : (
                <p className="eyebrow flex min-h-8 items-center px-2 font-semibold text-ink-faint">
                  {g.title}
                </p>
              )}
              {open && (
                <ul className="mt-0.5 space-y-0.5">
                  {items.map((n) => (
                    <li key={n.to}>
                      <NavLink item={n} group={g} {...p} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>
        {p.state === "ready" && p.setup && <SetupCard progress={p.setup} />}
      </div>
      {p.footer}
    </>
  );
}

function NavLink({
  item,
  group,
  path,
  pendingDecisions,
}: { item: NavItem; group: NavGroup } & SidebarProps) {
  const on = isActive(path, item.to);
  const icon = NAV_ICONS[item.to];
  const badge = item.to === "/inbox" ? pendingDecisions : 0;
  return (
    <Link
      to={item.to as never}
      aria-current={on ? "page" : undefined}
      className={`${linkClass} ${on ? active : rest}`}
    >
      {icon && (
        <IconText
          icon={icon}
          circle="sm"
          circleClassName={on ? AREA[group.area].solid : AREA[group.area].soft}
          className="min-w-0 [&>span:last-child]:truncate"
        >
          {item.label}
        </IconText>
      )}
      {badge > 0 && (
        <Badge
          className="ml-auto font-medium tabular-nums"
          aria-label={`${badge} pendientes de tu decisión`}
        >
          {count(badge)}
        </Badge>
      )}
    </Link>
  );
}

function Rail(p: SidebarProps & { retrying: boolean }) {
  // D12 · R1: the rail has no titles to unfold, so it lists every visible entry whatever the folding.
  const groups = shownGroups(p);
  const scroll = useScrollFade<HTMLElement>();
  return (
    <TooltipProvider delayDuration={150}>
      <Link to="/home" aria-label="Inicio" className="mb-3 mt-6">
        <Isotipo className="size-8" />
      </Link>
      {p.state === "ready" && (
        <RailTip label="Pregúntale a Nokko ⌘J">
          <button
            type="button"
            data-tour="agent"
            onClick={p.onAsk}
            aria-label="Pregúntale a Nokko"
            className={`${railItem} border border-hairline bg-paper-raised shadow-soft hover:border-hairline-firm`}
          >
            <IconText icon={AGENT_ICON} circle="sm" circleClassName={AREA[1].soft}>
              Pregúntale a Nokko
            </IconText>
          </button>
        </RailTip>
      )}
      <nav
        {...scroll}
        className={`mt-2 flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto overscroll-contain py-2 ${fade}`}
        aria-label="Secciones"
      >
        {p.state === "loading" && (
          <div
            aria-busy="true"
            aria-label="Cargando el menú"
            className="flex flex-col items-center gap-3"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <Skeleton key={i} className="size-7 rounded-full" />
            ))}
          </div>
        )}
        {p.state === "error" && (
          <Button
            variant="outline"
            size="sm"
            disabled={p.retrying}
            onClick={p.onRetry}
            className="px-2 text-xs"
          >
            {p.retrying ? "Reintentando…" : "Reintentar"}
          </Button>
        )}
        {groups.map(({ g, items }, gi) => (
          <ul key={g.key} className="flex flex-col items-center gap-1">
            {gi > 0 && <li aria-hidden="true" className="my-2 h-px w-6 bg-hairline" />}
            {items.map((n) => {
              const on = isActive(p.path, n.to);
              const icon = NAV_ICONS[n.to];
              const badge = n.to === "/inbox" ? p.pendingDecisions : 0;
              return (
                <li key={n.to}>
                  <RailTip label={n.label}>
                    <Link
                      to={n.to as never}
                      aria-current={on ? "page" : undefined}
                      className={`${railItem} ${on ? active : rest}`}
                    >
                      {icon && (
                        <IconText
                          icon={icon}
                          circle="sm"
                          circleClassName={on ? AREA[g.area].solid : AREA[g.area].soft}
                        >
                          {n.label}
                        </IconText>
                      )}
                      {badge > 0 && (
                        <span
                          className="absolute right-0 top-0 min-w-4 rounded-full bg-accent-brand px-1 text-center text-xs font-medium leading-4 tabular-nums text-accent-brand-foreground ring-2 ring-paper"
                          aria-label={`${badge} pendientes de tu decisión`}
                        >
                          {count(badge)}
                        </span>
                      )}
                    </Link>
                  </RailTip>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>
      {p.state === "ready" && p.setup && (
        <RailTip label={`Paso ${p.setup.step} de ${p.setup.of} · Seguir`}>
          <Link to="/onboarding" className={`${railItem} mb-2 bg-guide-soft`}>
            <IconText
              icon={NAV_ICONS["/onboarding"]!}
              circle="sm"
              circleClassName="bg-paper-raised text-ink"
            >
              {`Paso ${p.setup.step} de ${p.setup.of} · Seguir`}
            </IconText>
          </Link>
        </RailTip>
      )}
      {p.onExpand && (
        <button
          type="button"
          onClick={p.onExpand}
          aria-label="Abrir menú"
          title="Abrir menú ⌘B"
          className="mb-6 flex size-10 items-center justify-center rounded-full text-ink-mid hover:bg-paper-sunk hover:text-ink [&>span>span:last-child]:sr-only"
        >
          <IconText icon={ChevronRight} size="nav">
            Abrir menú
          </IconText>
        </button>
      )}
    </TooltipProvider>
  );
}

function RailTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8} className="rounded-full">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Puesta en marcha at the foot while something is missing (D8): pieza 6 as a band, «Paso N de 7 · Seguir». */
function SetupCard({ progress }: { progress: OnboardingProgress }) {
  const icon = NAV_ICONS["/onboarding"]!;
  return (
    <div className="px-3 pb-3 pt-2">
      <Link
        to="/onboarding"
        className="block min-h-11 overflow-hidden rounded-2xl bg-guide-soft text-ink transition-shadow hover:shadow-soft"
      >
        <span className="block h-16">
          <Illustration name="guia" format="banda" />
        </span>
        <span className="block px-3 pb-3 pt-1">
          <IconText
            icon={icon}
            circle="sm"
            circleClassName="bg-paper-raised text-ink"
            className="text-sm font-semibold"
          >
            Tu puesta en marcha
          </IconText>
          <span className="mt-1 block text-xs text-ink-mid">
            {progress.left === 1 ? "Te falta 1 paso" : `Te faltan ${progress.left} pasos`}
          </span>
          <span className="mt-0.5 block text-xs font-semibold text-area-1">
            Paso {progress.step} de {progress.of} · Seguir
          </span>
        </span>
      </Link>
    </div>
  );
}

/** V8: same geometry as the real bar (pill, group titles of 32 px, rows of 40 + 2 px), so nothing jumps on load. */
function FullSkeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando el menú" className="pt-1">
      <Skeleton className="h-10 w-full rounded-full" />
      {[3, 6, 7].map((n, gi) => (
        <div key={gi} className="mt-4">
          <div className="flex h-8 items-center px-2">
            <Skeleton className="h-3 w-16 rounded-full" />
          </div>
          <div className="mt-0.5 space-y-0.5">
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="flex h-10 items-center gap-2 pl-2">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <Skeleton
                  className="h-3 rounded-full"
                  style={{ width: `${45 + ((i * 17) % 35)}%` }}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MenuError({ onRetry, retrying }: { onRetry: () => unknown; retrying: boolean }) {
  return (
    <div role="alert" className="space-y-2 px-3 py-2">
      <p className="text-sm text-ink-mid">No pudimos cargar el menú.</p>
      <Button variant="outline" size="sm" disabled={retrying} onClick={onRetry}>
        {retrying ? "Reintentando…" : "Reintentar"}
      </Button>
    </div>
  );
}

function shownGroups(p: SidebarProps) {
  if (p.state !== "ready") return [];
  return NAV_GROUPS.map((g) => {
    const items = visibleItems(g, p.leader, p.advanced);
    return { g, items, open: groupOpen({ ...g, items }, p.path, p.openGroups[g.key]) };
  }).filter((x) => x.items.length > 0);
}
