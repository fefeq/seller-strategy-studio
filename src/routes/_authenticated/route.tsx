import { Menu, X } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { useEffect, useRef, useState } from "react";
import { BackgroundJobsWatcher } from "@/components/background";
import { NotificationCenter } from "@/components/notification-center";
import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { signOutAndClear } from "@/lib/session-cache";
import { SessionUnverifiedError } from "@/lib/session-check";
import { checkSession } from "@/lib/session";
import { SessionUnverified } from "@/components/session-unverified";
import { useMe } from "@/hooks/use-me";
import { ROLES, type Role } from "@/lib/roles";
import { canUseAdvisor } from "@/lib/advisor";
import {
  AGENT_ICON,
  NAV,
  NAV_ICONS,
  isActive,
  openOnArrival,
  readOpenGroups,
  saveOpenGroups,
  type NavGroupKey,
} from "@/lib/nav";
import { CommandPalette, useCommandPalette } from "@/components/command-palette";
import { OrgSwitcher } from "@/components/org-switcher";
import { ShellMain } from "@/components/shell-main";
import { AgentProvider, useAgent } from "@/components/agent";
import { useSetup } from "@/hooks/use-setup";
import { useOnboarding } from "@/hooks/use-onboarding";
import { onboardingProgress } from "@/lib/onboarding";
import { Sidebar, type SidebarProps, type SidebarState } from "@/components/shell/sidebar";
import { useDetectOnOpen } from "@/components/suggestions";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { queueCount } from "@/lib/decision-queue";
import { useLivePipeline } from "@/hooks/use-live-pipeline";
import { Lockup } from "@/components/brand";
import { AppPending } from "@/components/app-pending";
import { useTheme } from "@/components/theme-toggle";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNavAdvanced } from "@/hooks/use-nav-advanced";
import { personName } from "@/lib/person-name";
import { exitDemoMode, isDemoMode } from "@/lib/demo-mode";
import { DemoTour, demoTourSeen, markDemoTourSeen } from "@/components/demo-tour";
import { TourHost } from "@/components/tour/tour-host";
import { useTour, type Tour } from "@/hooks/use-tour-state";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // One GET /auth/v1/user per session token, not per navigation (NK-0098, src/lib/session-check.ts).
  // Only "none" goes to /auth; "unverified" (network, 5xx) keeps the session and shows a retry screen (NK-0112).
  beforeLoad: async () => {
    const session = await checkSession();
    if (session.status === "none") throw redirect({ to: "/auth" });
    if (session.status === "unverified") throw new SessionUnverifiedError();
  },
  // Only the guard's own error is handled here; any other error keeps going to the root boundary as before.
  errorComponent: ({ error }) => {
    if (error instanceof SessionUnverifiedError) return <SessionUnverified />;
    throw error;
  },
  // First load or reload: this route is client-only, so without a pending state nothing paints until the guard answers.
  pendingComponent: AppPending,
  pendingMs: 0,
  component: Shell,
});

function Shell() {
  const { data: me, error: meError, refetch: refetchMe } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  // Ronda 3B: local demo mode (dev server only). Leaving it reloads /auth so no demo cache or patch survives.
  const demo = import.meta.env.DEV && isDemoMode();
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => {
    if (demo && !demoTourSeen()) {
      markDemoTourSeen();
      setTourOpen(true);
    }
  }, [demo]);
  function leaveDemo() {
    exitDemoMode();
    window.location.replace("/auth");
  }
  async function signOut() {
    if (demo) return leaveDemo();
    await signOutAndClear(qc, supabase.auth);
    navigate({ to: "/auth", replace: true });
  }
  const role = me?.roles[0] as Role | undefined;
  const hasOrg = !!me?.currentOrg;
  useLivePipeline(demo ? undefined : me?.currentOrg?.org_id);
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useCollapsedSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const current = NAV.find((n) => isActive(path, n.to))?.label;
  const [paletteOpen, setPaletteOpen] = useCommandPalette();
  const [openGroups, setOpenGroups] = useOpenGroups(path);
  const leader = canUseAdvisor(me?.roles ?? []);
  const [advanced, setAdvanced] = useNavAdvanced(me?.user.id);
  useDetectOnOpen();
  const tour = useTour({
    userId: me?.user.id,
    orgId: me?.currentOrg?.org_id,
    roles: me?.roles ?? [],
    demo,
    path,
  });
  const pendingDecisions = queueCount(useDecisionQueue().data?.items ?? []);
  const setup = useSetupProgress();
  // D9: the bar never sits empty: skeleton while the person loads, an error with «Reintentar» if that read failed.
  const menuState: SidebarState = me
    ? hasOrg
      ? "ready"
      : "no-org"
    : meError
      ? "error"
      : "loading";

  // Close the mobile menu whenever the route changes (links, back button, redirects).
  useEffect(() => setNavOpen(false), [path]);

  // Swipe left on the open drawer closes it.
  const touchX = useRef<number | null>(null);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      touchX.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchX.current != null && e.changedTouches[0].clientX - touchX.current < -60)
        setNavOpen(false);
      touchX.current = null;
    },
  };

  // Same sidebar content on desktop (bar or rail) and on mobile (drawer under the top bar): components/shell/sidebar.
  const sidebar = (mode: "full" | "rail" | "drawer") => (
    <AgentSidebar
      mode={mode}
      path={path}
      state={menuState}
      onRetry={() => void refetchMe()}
      leader={leader}
      advanced={advanced}
      openGroups={openGroups}
      onToggleGroup={(key, open) => setOpenGroups({ ...openGroups, [key]: open })}
      onAsked={() => setNavOpen(false)}
      pendingDecisions={pendingDecisions}
      setup={setup}
      onExpand={mode === "rail" ? () => setCollapsed(false) : undefined}
      orgSwitcher={
        me &&
        hasOrg && (
          <OrgSwitcher
            memberships={me.memberships}
            archived={me.archived}
            current={me.currentOrg}
            userId={me.user.id}
          />
        )
      }
      footer={
        <UserMenu
          name={personName(me)}
          role={role ? (ROLES[role]?.label ?? "") : ""}
          advanced={advanced}
          onAdvanced={setAdvanced}
          onCollapse={mode === "drawer" ? undefined : () => setCollapsed(true)}
          onSignOut={signOut}
          tour={tour.menu}
          onTour={() => {
            // On the phone the menu lives in the drawer: it closes so the tour does not open over it.
            setNavOpen(false);
            tour.openFromMenu();
          }}
        />
      }
    />
  );

  return (
    <AgentProvider>
      <BackgroundJobsWatcher userId={me?.user.id} />
      <div className="flex min-h-screen flex-col md:flex-row">
        {/* Mobile top bar: brand + current section + menu toggle. It stays above the drawer so ☰/✕ always works. */}
        <header
          className={`sticky top-0 ${navOpen ? "z-[60]" : "z-30"} border-b border-hairline bg-sidebar pt-[env(safe-area-inset-top)] text-sidebar-foreground md:hidden`}
        >
          <div className="flex h-14 items-center justify-between gap-1 px-2.5 min-[400px]:gap-3 min-[400px]:px-4">
            <Link to="/home" className="shrink-0" aria-label="Inicio">
              <Lockup />
            </Link>
            {current && (
              <span className="hidden min-w-0 truncate text-sm text-ink-mid min-[420px]:inline">
                {current}
              </span>
            )}
            {/* «Cerrar» is ~5 px wider than «Menú»: with the drawer open, below 400 px «Buscar» steps aside so the bar
                fits at 360 px (measured 2026-11-21: 366 px page with «Avisos · 9+»). It comes back when the drawer closes. */}
            <button
              onClick={() => setPaletteOpen(true)}
              aria-label="Buscar"
              className={`ml-auto ${navOpen ? "hidden min-[400px]:flex" : "flex"} min-h-11 min-w-11 shrink-0 items-center justify-center px-1 text-sm text-ink-mid`}
            >
              Buscar
            </button>
            <NotificationCenter
              userId={me?.user.id}
              className={navOpen ? "ml-auto shrink-0 min-[400px]:ml-0" : "shrink-0"}
            />
            <button
              onClick={() => setNavOpen((o) => !o)}
              aria-label={navOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={navOpen}
              aria-controls="mobile-nav"
              className="-mr-2 flex h-11 shrink-0 items-center justify-center px-1 text-sm text-ink"
            >
              <IconText icon={navOpen ? X : Menu} size="nav">
                {navOpen ? "Cerrar" : "Menú"}
              </IconText>
            </button>
          </div>
        </header>
        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetContent
            id="mobile-nav"
            side="left"
            {...swipe}
            // Starts under the top bar; the bar's ✕ closes it (the sheet's own X is hidden).
            className="top-[calc(3.5rem+env(safe-area-inset-top))] flex h-auto w-[85vw] max-w-xs flex-col gap-0 border-hairline bg-paper p-0 text-sidebar-foreground md:hidden [&>button:first-child]:sr-only [&>button:first-child]:focus:not-sr-only"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <SheetTitle className="sr-only">Menú</SheetTitle>
            {sidebar("drawer")}
          </SheetContent>
        </Sheet>

        {/* Desktop/tablet (DESIGN §5, P7): the bar on paper without a border, or the rail of circles (remembered). */}
        {collapsed ? (
          <aside className="sticky top-0 hidden h-screen w-16 shrink-0 flex-col items-center bg-paper text-sidebar-foreground md:flex">
            {sidebar("rail")}
          </aside>
        ) : (
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-paper text-sidebar-foreground md:flex">
            {sidebar("full")}
          </aside>
        )}
        {/* From md the work area is a white panel, radius 20, 8 px from the window edge (DESIGN §5). */}
        <main
          tabIndex={-1}
          className="min-w-0 flex-1 outline-none md:m-2 md:ml-0 md:min-h-[calc(100vh-1rem)] md:rounded-2xl md:border md:border-hairline md:bg-paper-raised md:shadow-soft"
        >
          {demo && <DemoBanner onExit={leaveDemo} onGuide={() => setTourOpen(true)} />}
          {hasOrg && <TopBar onSearch={() => setPaletteOpen(true)} userId={me?.user.id} />}
          <ShellMain outlet={<Outlet key={me?.currentOrg?.org_id} />} />
        </main>
        {demo && <DemoTour open={tourOpen} onClose={() => setTourOpen(false)} />}
        <TourHost tour={tour} />
        {hasOrg && <BottomBar />}
        {hasOrg && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />}
      </div>
    </AgentProvider>
  );
}

/** Ronda 3B: reminds that the data is fictitious and nothing reaches Supabase; «Salir» ends the demo. */
function DemoBanner({ onExit, onGuide }: { onExit: () => void; onGuide: () => void }) {
  return (
    <div
      role="status"
      className="flex min-h-11 items-center justify-between gap-3 border-b border-hairline bg-lime-soft px-4 text-sm text-ink md:px-6 lg:px-10"
    >
      <span className="min-w-0 truncate">
        <strong className="font-semibold">Modo demo local</strong>
        <span className="hidden text-ink-mid sm:inline"> · datos ficticios, nada se guarda</span>
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={onGuide}
          className="min-h-11 shrink-0 px-1 font-medium underline decoration-hairline-firm underline-offset-4"
        >
          Ver guía
        </button>
        <button
          type="button"
          onClick={onExit}
          className="min-h-11 shrink-0 px-1 font-medium underline decoration-hairline-firm underline-offset-4"
        >
          Salir
        </button>
      </span>
    </div>
  );
}

/** Desktop top bar: search (⌘K) and notices. The agent left it for «Pregúntale a Nokko» in the sidebar (P7, X5). */
function TopBar({ onSearch, userId }: { onSearch: () => void; userId: string | undefined }) {
  return (
    <div className="sticky top-0 z-30 hidden h-14 items-center gap-3 rounded-t-2xl border-b border-hairline bg-paper-raised/85 px-6 backdrop-blur md:flex lg:px-10">
      <button
        onClick={onSearch}
        className="flex h-9 w-full max-w-md items-center justify-between rounded-full border border-hairline bg-paper px-4 text-sm text-ink-faint hover:border-hairline-firm"
      >
        Buscar cuentas, leads, pantallas…
        <kbd className="rounded bg-paper-sunk px-1.5 py-0.5 text-xs font-medium text-ink-mid">
          ⌘K
        </kbd>
      </button>
      <div className="ml-auto flex items-center gap-4">
        <NotificationCenter userId={userId} />
      </div>
    </div>
  );
}

/**
 * Which folding groups are open, remembered in this browser under nokko-nav-groups-v2 (lib/nav). The click rules
 * (D12 · R2); arriving at a page of a folded group opens it once, so the active entry is never hidden.
 */
function useOpenGroups(path: string) {
  const [v, set] = useState<Partial<Record<NavGroupKey, boolean>>>({});
  useEffect(() => {
    const saved = readOpenGroups();
    const next = openOnArrival(saved, path);
    set(next);
    if (next !== saved) saveOpenGroups(next);
  }, [path]);
  const save = (n: Partial<Record<NavGroupKey, boolean>>) => {
    set(n);
    saveOpenGroups(n);
  };
  return [v, save] as const;
}

/** Sidebar open/closed on desktop, remembered in this browser (best effort: storage can be blocked). */
function useCollapsedSidebar() {
  const KEY = "nokko-sidebar-collapsed";
  const [collapsed, set] = useState(() => {
    try {
      return typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const setCollapsed = (v: boolean) => {
    set(v);
    try {
      localStorage.setItem(KEY, v ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  // ⌘/Ctrl + B toggles it, like most editors.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "b" &&
        !(e.target as HTMLElement)?.closest?.("input, textarea, [contenteditable=true]")
      ) {
        e.preventDefault();
        set((c) => {
          const v = !c;
          try {
            localStorage.setItem(KEY, v ? "1" : "0");
          } catch {
            /* ignore */
          }
          return v;
        });
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  return [collapsed, setCollapsed] as const;
}

/** Mobile bottom bar: the four places used most plus the agent, one thumb away (icon over label, 60 px tall). */
function BottomBar() {
  const { open } = useAgent();
  const pendingDecisions = queueCount(useDecisionQueue().data?.items ?? []);
  const tabs = [
    { to: "/home", label: "Inicio", badge: 0 },
    { to: "/inbox", label: "Sugerencias", badge: pendingDecisions },
    { to: "/leads", label: "Leads", badge: 0 },
    { to: "/deals", label: "Pipeline", badge: 0 },
  ] as const;
  const item =
    "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center border-t-2 border-transparent text-xs leading-tight text-ink-mid";
  const stack = "max-w-full flex-col [&>span]:max-w-full [&>span]:truncate";
  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(3.75rem+env(safe-area-inset-bottom))] border-t border-hairline bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:hidden"
    >
      {tabs.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          className={`${item} relative data-[status=active]:border-ink data-[status=active]:font-semibold data-[status=active]:text-ink`}
        >
          <IconText icon={NAV_ICONS[t.to]} size="nav" className={stack}>
            {t.label}
          </IconText>
          {t.badge > 0 && (
            <span
              className="absolute left-1/2 top-1 ml-2 rounded-full bg-signal px-1 text-xs font-semibold tabular-nums leading-4 text-ink-reverse"
              aria-label={`${t.badge} pendientes`}
            >
              {t.badge > 9 ? "9+" : t.badge}
            </span>
          )}
        </Link>
      ))}
      <button
        data-tour="agent"
        onClick={() => open()}
        className={item}
        aria-label="Abrir agente GTM"
      >
        <IconText icon={AGENT_ICON} size="nav" className={stack}>
          Agente
        </IconText>
      </button>
    </nav>
  );
}

/** The sidebar inside AgentProvider: «Pregúntale a Nokko» opens the same panel as ⌘J (CA2). */
function AgentSidebar({ onAsked, ...p }: Omit<SidebarProps, "onAsk"> & { onAsked: () => void }) {
  const { open } = useAgent();
  return (
    <Sidebar
      {...p}
      onAsk={() => {
        onAsked();
        open();
      }}
    />
  );
}

/** The Puesta en marcha card at the foot of the bar (D8): «Paso N de 7 · Seguir» while something is missing. */
function useSetupProgress() {
  const { data: session } = useOnboarding();
  const { data } = useSetup();
  return onboardingProgress(session, data?.status.pct);
}

/** Sidebar footer: who you are, and the personal preferences (advanced links, theme, fold) behind one menu. */
function UserMenu({
  name,
  role,
  advanced,
  onAdvanced,
  onCollapse,
  onSignOut,
  tour,
  onTour,
}: {
  name: string;
  role: string;
  advanced: boolean;
  onAdvanced: (v: boolean) => void;
  onCollapse: (() => void) | undefined;
  onSignOut: () => void;
  tour: Tour["menu"];
  onTour: () => void;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <div className="border-t border-hairline p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:pb-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex min-h-11 w-full min-w-0 flex-col items-start justify-center rounded-lg px-3 py-1.5 text-left text-sm hover:bg-paper-sunk"
          >
            <span className="w-full truncate font-medium">{name || "Tu cuenta"}</span>
            {role && <span className="eyebrow w-full truncate">{role}</span>}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuLabel className="truncate">{name || "Tu cuenta"}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={advanced}
            onCheckedChange={(v) => onAdvanced(v === true)}
            onSelect={(e) => e.preventDefault()}
          >
            Modo avanzado
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={theme === "dark"}
            onCheckedChange={(v) => setTheme(v === true ? "dark" : "light")}
            onSelect={(e) => e.preventDefault()}
          >
            Modo oscuro
          </DropdownMenuCheckboxItem>
          {onCollapse && (
            <DropdownMenuItem onSelect={onCollapse}>
              Plegar menú
              <DropdownMenuShortcut>⌘B</DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          {tour && (
            <DropdownMenuItem onSelect={onTour}>
              {tour.label}
              {tour.counter && (
                <DropdownMenuShortcut className="tabular-nums tracking-normal text-ink-faint opacity-100">
                  {tour.counter}
                </DropdownMenuShortcut>
              )}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onSignOut}>Cerrar sesión</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
