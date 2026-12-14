// specs/ui-amigable capa 3 (CA3, E2–E5; escenarios E-3.1, 3.2, 3.5–3.8, 3.10): Inicio «¿Qué movemos hoy?» mounted with
// fictional data (Acme Demo). Hooks, the router, the agent panel and the server functions are replaced: no network and
// no AI. The counting rules have their own unit test (src/lib/home-cards.test.ts); this one checks the composition.
import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

type Fixture = {
  roles: string[];
  hasOrg: boolean;
  queue: {
    items: { key: string; kind: string; priority: 1 | 2 | 3; title: string }[];
    failed: string[];
  };
  home: {
    deals: Record<string, unknown>[];
    meetings: Record<string, unknown>[];
    people: unknown[];
    accounts: Record<string, unknown>[];
  };
  onboarding: { step: string; completed_at: string | null } | null;
  pct: number;
  aiPaused: boolean;
  aiReadFailed?: boolean;
  staleLoading?: boolean;
  segmentsFailed?: boolean;
  paused?: { name: string }[];
  pausedLoading?: boolean;
};

const h = vi.hoisted(() => ({
  f: null as unknown as Fixture,
  open: vi.fn(),
  pausedEnabled: [] as boolean[],
}));

const ACME = (): Fixture => ({
  roles: ["owner"],
  hasOrg: true,
  queue: {
    items: [
      { key: "s:1", kind: "suggestion", priority: 1, title: "Llamar a Norte SA" },
      { key: "s:2", kind: "suggestion", priority: 1, title: "Revisar Delta SRL" },
      { key: "s:3", kind: "suggestion", priority: 1, title: "Kappa SA" },
    ],
    failed: [],
  },
  home: {
    deals: [
      { id: "d1", stage: "demo", amount: 1000, probability: 40, health: "red", owner_id: "u1" },
      { id: "d2", stage: "proposal", amount: 2000, probability: 60, health: "red", owner_id: "u2" },
    ].map((d) => ({
      segment_id: null,
      close_date: null,
      closed_at: null,
      created_at: "2026-10-01T00:00:00Z",
      updated_at: new Date().toISOString(),
      account_id: null,
      name: "Deal",
      ...d,
    })),
    meetings: [],
    people: [],
    accounts: ["a1", "a2", "a3", "a4", "a5"].map((id) => ({
      id,
      name: id,
      health: "green",
      industry: null,
      size: "11–50 empleados",
      country: "ES",
      owner_id: "u1",
    })),
  },
  onboarding: { step: "diagnosis", completed_at: null },
  pct: 60,
  aiPaused: false,
});

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      user: { id: "u1" },
      roles: h.f.roles,
      profile: { full_name: "Laura Demo" },
      currentOrg: h.f.hasOrg ? { org_id: "o1", currency: "EUR" } : null,
      memberships: [],
      archived: [],
    },
  }),
  useCurrency: () => ({ currency: "EUR", symbol: "€", money: (n: number) => `${n} €` }),
}));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: { status: { pct: h.f.pct } } }) }));
vi.mock("@/hooks/use-onboarding", () => ({ useOnboarding: () => ({ data: h.f.onboarding }) }));
vi.mock("@/hooks/use-decision-queue", () => ({
  useDecisionQueue: () => ({ data: h.f.queue, isPending: false, isError: false }),
}));
vi.mock("@/hooks/screen-queries", () => ({
  homeQuery: { queryKey: ["home-test"], queryFn: async () => h.f.home },
  settle: async () => undefined,
}));
vi.mock("@/components/stale-settings", () => ({
  useStaleSettings: () =>
    h.f.staleLoading
      ? { data: undefined, isLoading: true, isError: false }
      : {
          data: { segments: [], staleDays: null, segmentsFailed: !!h.f.segmentsFailed },
          isLoading: false,
          isError: false,
        },
}));
vi.mock("@/hooks/use-paused-sources", () => ({
  usePausedSources: (enabled: boolean) => {
    h.pausedEnabled.push(enabled);
    return !enabled || h.f.pausedLoading
      ? { data: undefined, isLoading: enabled, isError: false }
      : { data: h.f.paused ?? [], isLoading: false, isError: false };
  },
}));
vi.mock("@/components/home/today-inbox", () => ({
  TodayInbox: () => <section data-testid="today">Hoy</section>,
}));
vi.mock("@/hooks/use-home-today", () => ({
  useTodayTasks: () => ({ data: [], isLoading: false }),
  useHomeReplies: () => ({ data: null, isLoading: false }),
  useNextMeeting: () => ({ data: null, isLoading: false }),
  useLeadsToQualify: () => ({ data: 0, isLoading: false }),
}));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: h.open }) }));
vi.mock("@/components/org-create", () => ({ OrgCreateForm: () => <div /> }));
vi.mock("@/lib/orchestrator.functions", () => ({ orchestratorStatus: {} }));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => async () => ({
    ai: { paused: h.f.aiPaused, readFailed: !!h.f.aiReadFailed, limit: 50 },
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: ({
    to,
    search,
    params,
    hash,
    children,
    className,
  }: {
    to: string;
    search?: Record<string, string | undefined>;
    params?: Record<string, string>;
    hash?: string;
    children: ReactNode;
    className?: string;
  }) => {
    const path = params ? to.replace("$id", params.id ?? "") : to;
    const defined = Object.entries(search ?? {}).filter((e): e is [string, string] => e[1] != null);
    const qs = defined.length ? `?${new URLSearchParams(defined)}` : "";
    return (
      <a href={`${path}${qs}${hash ? `#${hash}` : ""}`} className={className}>
        {children}
      </a>
    );
  },
}));

import { Route } from "./home";

async function mount(f: Fixture) {
  h.f = f;
  const Page = Route.options.component as () => ReactNode;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <Page />
    </QueryClientProvider>,
  );
}
const cardList = () => screen.findByRole("list", { name: "Lo que puedes mover hoy" });

beforeEach(() => {
  h.open.mockReset();
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: false,
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

describe("Inicio «¿Qué movemos hoy?» (E2, E-3.1)", () => {
  it("greeting, the question as h1, the field, 4 cards in order and «Mientras tanto»", async () => {
    await mount(ACME());
    expect(screen.getByText("Hola, Laura")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("¿Qué movemos hoy?");
    expect(screen.getByRole("textbox", { name: "¿Qué movemos hoy?" })).toBeEnabled();
    const links = within(await cardList()).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/inbox?item=s%3A1",
      "/deals",
      "/accounts?filtro=sin-completar",
      "/onboarding",
    ]);
    expect(links[0]).toHaveTextContent("Decide lo urgente");
    expect(links[0]).toHaveTextContent("3 decisiones urgentes te esperan");
    expect(links[2]).toHaveTextContent("Completa 5 cuentas");
    expect(links[3]).toHaveTextContent("Te faltan 3 de 7 pasos");
    expect(screen.getByRole("heading", { name: "Mientras tanto" })).toBeInTheDocument();
    expect(screen.getByTestId("today")).toBeInTheDocument();
  });

  it("one primary only: no «Completar con IA», no «Nuevo deal», no old guide cards (X13)", async () => {
    await mount(ACME());
    await cardList();
    expect(screen.queryByText(/Completar con IA/)).toBeNull();
    expect(screen.queryByText(/Nuevo deal/)).toBeNull();
    expect(screen.queryByText(/Primeros pasos|Ahora ·/)).toBeNull();
  });

  it("each card has its illustration hidden from screen readers", async () => {
    await mount(ACME());
    const first = within(await cardList()).getAllByRole("listitem")[0]!;
    const svgs = first.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThan(0);
    for (const s of svgs) expect(s).toHaveAttribute("aria-hidden", "true");
  });
});

describe("AE (E-3.2)", () => {
  it("sees no company risk card and no accounts card", async () => {
    const f = ACME();
    f.roles = ["ae"];
    f.onboarding = null;
    await mount(f);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("¿Qué movemos hoy?");
    const links = within(await cardList()).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      expect.stringContaining("Revisa tus sugerencias"),
    ]);
  });
});

describe("up to date, new company and failures (E-3.5, E-3.6, E-3.7)", () => {
  it("0 cards: piece «dia» and «Estás al día. Pregúntale a Nokko qué preparar»; the field stays on", async () => {
    const f = ACME();
    f.queue = { items: [], failed: [] };
    f.home.deals = [];
    f.home.accounts = [];
    f.onboarding = { step: "roadmap", completed_at: null };
    f.pct = 100;
    await mount(f);
    expect(await screen.findByText("Estás al día")).toBeInTheDocument();
    expect(screen.getByText("Pregúntale a Nokko qué preparar.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lo que puedes mover hoy" })).toBeNull();
    expect(screen.getByRole("textbox", { name: "¿Qué movemos hoy?" })).toBeEnabled();
  });

  it("with the queue failed it never says «Estás al día» and no card says 0", async () => {
    const f = ACME();
    f.queue = { items: [], failed: ["suggestions"] };
    f.home.deals = [];
    f.home.accounts = [];
    f.pct = 100;
    f.onboarding = { step: "roadmap", completed_at: null };
    await mount(f);
    await screen.findByTestId("today");
    expect(screen.queryByText("Estás al día")).toBeNull();
    expect(screen.queryByRole("list", { name: "Lo que puedes mover hoy" })).toBeNull();
  });

  it("new company: one card «Empieza tu puesta en marcha» to the onboarding", async () => {
    const f = ACME();
    f.onboarding = null;
    f.pct = 0;
    f.home.deals = [];
    f.home.accounts = [];
    await mount(f);
    const links = within(await cardList()).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("Empieza tu puesta en marcha");
    expect(links[0]).toHaveAttribute("href", "/onboarding");
  });

  it("without a company: one card «Crea tu empresa» that opens the form", async () => {
    const f = ACME();
    f.hasOrg = false;
    await mount(f);
    const list = await cardList();
    expect(within(list).getByRole("button", { name: /Crea tu empresa/ })).toBeInTheDocument();
  });
});

describe("AI paused (E-3.8)", () => {
  it("Owner: the field is off with «Ver el tope»; the cards still navigate", async () => {
    const f = ACME();
    f.aiPaused = true;
    await mount(f);
    expect(await screen.findByRole("link", { name: "Ver el tope" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "¿Qué movemos hoy?" })).toBeDisabled();
    expect(within(await cardList()).getAllByRole("link")).toHaveLength(4);
    expect(h.open).not.toHaveBeenCalled();
  });
  it("V8: a monthly cap that exists says when it resumes (the 1st of next month)", async () => {
    const f = ACME();
    f.aiPaused = true;
    await mount(f);
    expect(await screen.findByText(/Se reanuda el 1 de /)).toBeInTheDocument();
  });
  it("a spend that could not be read is not a pause by the cap: the field stays on", async () => {
    const f = ACME();
    f.aiPaused = true;
    f.aiReadFailed = true;
    await mount(f);
    await cardList();
    expect(screen.getByRole("textbox", { name: "¿Qué movemos hoy?" })).toBeEnabled();
    expect(screen.queryByText(/La IA está en pausa/)).toBeNull();
  });
  it("AE: «Pídele al Owner que lo revise.»", async () => {
    const f = ACME();
    f.roles = ["ae"];
    f.aiPaused = true;
    await mount(f);
    expect(await screen.findByText("Pídele al Owner que lo revise.")).toBeInTheDocument();
  });
});

describe("source guards (E-3.7, E-3.10)", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("Inicio no longer mounts the old guide or roadmap cards, nor the strip of three figures", () => {
    const src = read("src/routes/_authenticated/home.tsx");
    expect(src).not.toMatch(/guide-card|onboarding\/home-card|NewDealButton|NowCard|RoadmapCard/);
    expect(src).toMatch(/<AskNokko/);
    expect(src).toMatch(/<HomeCards/);
  });
  it("the cards only navigate: no job, enrichment or AI call behind them", () => {
    for (const f of ["src/components/home/home-cards.tsx", "src/lib/home-cards.ts"]) {
      const src = read(f);
      expect(src, f).not.toMatch(
        /useJob|useServerFn|enrich|\bcompleteAccount\b|useAgent|\.functions"/,
      );
    }
  });
  it("homeQuery gains only columns, never a fetchAll", () => {
    const src = read("src/hooks/screen-queries.ts");
    const home = src.slice(
      src.indexOf("export const homeQuery"),
      src.indexOf("export const accountsQuery"),
    );
    expect(home).not.toMatch(/fetchAll/);
    expect(home).toMatch(/industry,size,country,owner_id/);
    // R3/R4: the next meeting and the SDR count are their own filtered reads, never the company's lists.
    expect(read("src/routes/_authenticated/home.tsx")).not.toMatch(/leadsQuery|fetchAll/);
    expect(read("src/hooks/use-home-today.ts")).not.toMatch(/leadsQuery|fetchAll|select\("\*"\)/);
  });
});

describe("R6: the cards wait for every source of the role", () => {
  const aeStale = () => {
    const f = ACME();
    f.roles = ["ae"];
    f.onboarding = null;
    f.queue = { items: [], failed: [] };
    f.home.deals = [
      { ...f.home.deals[0]!, owner_id: "u1", health: "green", updated_at: "2026-09-01T00:00:00Z" },
    ];
    return f;
  };
  it("while the stale settings load, a skeleton and no card pops in alone", async () => {
    const f = aeStale();
    f.staleLoading = true;
    await mount(f);
    await screen.findByTestId("today");
    expect(
      screen.getByRole("status", { name: "Cargando lo que puedes mover hoy" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lo que puedes mover hoy" })).toBeNull();
  });
  it("with the segments unread, «Retoma tus deals» has no number (no default threshold)", async () => {
    const f = aeStale();
    await mount(f);
    expect(within(await cardList()).getByText("Retoma tus deals")).toBeInTheDocument();
    cleanup();
    const g = aeStale();
    g.segmentsFailed = true;
    await mount(g);
    await screen.findByTestId("today");
    expect(screen.queryByText("Retoma tus deals")).toBeNull();
    expect(screen.queryByText("Estás al día")).toBeNull();
  });
});

describe("V1, V3, V4: card layout", () => {
  it("4 cards: 4 columns from lg; band with a hairline below; text from the top", async () => {
    await mount(ACME());
    const list = await cardList();
    expect(list.className).toMatch(/lg:grid-cols-4/);
    const card = within(list).getAllByRole("link")[0]!;
    const band = card.querySelector("[data-band]")!;
    expect(band.className).toMatch(/border-b/);
    expect(band.className).toMatch(/border-hairline/);
    expect(card.querySelector("[data-card-text]")!.className).toMatch(/md:justify-start/);
  });
  it("1 card from md: one column, horizontal across the width with the square at the left", async () => {
    const f = ACME();
    f.onboarding = null;
    f.home.deals = [];
    f.home.accounts = [];
    await mount(f);
    const list = await cardList();
    expect(list.className).toMatch(/md:grid-cols-1/);
    expect(list.className).not.toMatch(/lg:grid-cols-[2-4]/);
    const card = within(list).getByRole("link");
    expect(card.className).toMatch(/md:flex-row/);
    expect(card.querySelector("[data-band]")).toBeNull();
    expect(card.querySelector("[data-square]")!.className).not.toMatch(/md:hidden/);
  });
  it("3 cards: 3 columns from lg", async () => {
    const f = ACME();
    f.onboarding = { step: "roadmap", completed_at: null };
    f.pct = 100;
    await mount(f);
    expect((await cardList()).className).toMatch(/lg:grid-cols-3/);
  });
});

// specs/avisos-cupo CA3 (E1, E2; escenarios T2, T3): the card of a paused connection.
describe("paused connection card (CA3)", () => {
  const paused = () => ({ ...ACME(), paused: [{ name: "Webhook Demo A" }] });

  it.each(["owner", "sales_leader", "marketing"])(
    "%s: first card, to Entrada de leads",
    async (role) => {
      h.pausedEnabled.length = 0;
      const f = paused();
      f.roles = [role];
      await mount(f);
      const links = within(await cardList()).getAllByRole("link");
      expect(links.length).toBeLessThanOrEqual(4);
      expect(links[0]).toHaveTextContent("Reactiva tu conexión");
      expect(links[0]).toHaveTextContent(
        "Webhook Demo A se pausó por su límite diario y rechaza los envíos",
      );
      expect(links[0]).toHaveAttribute("href", "/leads/entrada");
      expect(h.pausedEnabled.at(-1)).toBe(true);
    },
  );

  it.each(["ae", "sdr"])("%s: the connections are not even read", async (role) => {
    h.pausedEnabled.length = 0;
    const f = paused();
    f.roles = [role];
    await mount(f);
    await screen.findByTestId("today");
    expect(screen.queryByText("Reactiva tu conexión")).toBeNull();
    expect(h.pausedEnabled.length).toBeGreaterThan(0);
    expect(h.pausedEnabled).not.toContain(true);
  });

  it("while the connections load, the cards wait", async () => {
    const f = paused();
    f.pausedLoading = true;
    await mount(f);
    await screen.findByTestId("today");
    expect(
      screen.getByRole("status", { name: "Cargando lo que puedes mover hoy" }),
    ).toBeInTheDocument();
  });
});
