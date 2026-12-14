// specs/ui-amigable capa 4 (E-4.6): Leads and Pipeline with no data show their illustrated piece and only that; with
// data, or while the read has not answered, no illustration. «-» so the router ignores it. Fictional data.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  queue: { items: [] as { priority: number; kind: string }[], failed: [] as string[] },
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string, single = false): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown, r?: (e: unknown) => unknown) =>
                Promise.resolve({
                  data: single ? null : (h.tables[table] ?? []).slice(),
                  error: null,
                }).then(f, r)
            : () => chain(table, single || p === "maybeSingle"),
      },
    );
  return {
    supabase: {
      from: (t: string) => chain(t),
      rpc: () => chain("rpc"),
      channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
      removeChannel: () => {},
    },
  };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { user: { id: "u1" }, roles: ["owner"], currentOrg: { org_id: "o1", currency: "EUR" } },
  }),
  useCurrency: () => ({ currency: "EUR", symbol: "€", money: (n: number) => `${n} €` }),
}));
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (f: unknown) => f,
  createServerFn: () => {
    const b: Record<string, unknown> = {};
    for (const m of ["middleware", "validator", "inputValidator", "handler"]) b[m] = () => b;
    return b;
  },
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => vi.fn(),
  }),
  useNavigate: () => vi.fn(),
  useSearch: () => ({}),
  useRouterState: ({ select }: { select: (r: unknown) => unknown }) =>
    select({ location: { pathname: "/leads" } }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ docked: false }) }));
vi.mock("@/components/quick-actions", () => ({ LeadQuickActions: () => null }));
vi.mock("@/components/company-logo", () => ({ CompanyLogo: () => null }));
vi.mock("@/components/background", () => ({
  useLeadTouched: () => vi.fn(),
  useJob: () => ({ running: false, start: vi.fn() }),
}));
vi.mock("@/components/leads/lead-detail", () => ({ LeadDetail: () => null }));
vi.mock("@/components/leads/lead-dialogs", () => ({
  AutoEnrichItem: () => null,
  NewLead: () => <button>Nuevo lead</button>,
  SlaSettings: () => null,
}));
vi.mock("@/components/leads/lead-qualification", () => ({
  QualSettingsDialog: () => null,
  QualTag: () => null,
  QualifyPending: () => null,
  useQualifyPending: () => ({ shown: false }),
  leadQualView: () => ({}),
}));
vi.mock("@/components/board-dnd", () => ({
  BoardDnd: ({ children }: { children: ReactNode }) => <div data-board>{children}</div>,
  // Pipeline passes a render function, Leads passes elements.
  DragCard: ({ children }: { children: ReactNode | ((d: object) => ReactNode) }) => (
    <div>{typeof children === "function" ? children({ dragging: false }) : children}</div>
  ),
  DropColumn: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/stage-settings", () => ({
  StageSettings: () => null,
  useStages: () => ({
    stages: [{ key: "discovery", label: "Discovery", probability: 10, position: 0 }],
  }),
}));
vi.mock("@/components/stale-settings", () => ({
  StaleSettings: () => null,
  useStaleSettings: () => ({ data: null }),
}));
vi.mock("@/components/new-deal", () => ({
  NewDealButton: () => <button>Nuevo deal</button>,
}));
vi.mock("@/components/loss-reason", () => ({ LossDialog: () => null, LossSection: () => null }));
vi.mock("@/components/deal-lines", () => ({
  DealLinesEditor: () => null,
  useDealLines: () => ({ lines: [] }),
}));

vi.mock("@/hooks/use-decision-queue", () => ({
  useDecisionQueue: () => ({ data: h.queue, isError: false }),
}));
vi.mock("@/components/queue/queue-view", () => ({
  PartialErrorStrip: () => null,
  QueueView: () => null,
}));
vi.mock("@/components/strategy-execute", () => ({ AppliedChanges: () => null }));
vi.mock("@/components/suggestion-board", () => ({ SuggestionBoard: () => null }));
// specs/sugerencia-resultado: «¿Cómo salió?» and the local migration have their own tests.
vi.mock("@/components/outcomes/how-did-it-go", () => ({ HowDidItGo: () => null }));
vi.mock("@/components/outcomes/use-local-outcome-migration", () => ({
  useLocalOutcomeMigration: () => undefined,
}));

import { Route as Inbox } from "./inbox";
import { Route as Leads } from "./leads.index";
import { Route as Deals } from "./deals";

function show(route: { options: unknown }) {
  const C = (route.options as { component: () => React.JSX.Element }).component;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <C />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  for (const k of Object.keys(h.tables)) delete h.tables[k];
  h.queue = { items: [], failed: [] };
});
const heading = () => screen.getByRole("heading", { level: 1 });
const noEyebrow = (text: string) =>
  expect(screen.queryByText(text, { selector: "p.eyebrow" })).toBeNull();
afterEach(cleanup);

describe("Leads without leads", () => {
  it("is the leads piece, one primary, and nothing with data next to it", async () => {
    show(Leads);
    expect(await screen.findByText("Aún no hay leads")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-illustration="leads"]')).toHaveLength(1);
    expect(screen.queryByText("Leads abiertos")).toBeNull();
    expect(screen.queryByText("Retrasados")).toBeNull();
    expect(screen.queryByText(/Conversión por origen/)).toBeNull();
    expect(screen.getAllByRole("link", { name: /Subir CSV/ })).toHaveLength(1);
    // V5
    expect(
      screen.getByText(/Sube un CSV, créalos a mano o conéctalos en/, { exact: false }),
    ).toHaveTextContent("Sube un CSV, créalos a mano o conéctalos en Entrada de leads.");
  });
  it("V4: «Tus leads» with no eyebrow over it", async () => {
    show(Leads);
    await screen.findByText("Aún no hay leads");
    expect(heading()).toHaveTextContent("Tus leads");
    noEyebrow("Leads");
  });
});

describe("Pipeline without deals", () => {
  it("is the pipeline piece with one «Nuevo deal», no board and no zero figures", async () => {
    show(Deals);
    expect(await screen.findByText("Aún no hay deals")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-illustration="pipeline"]')).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Nuevo deal" })).toHaveLength(1);
    expect(screen.queryByText("Pipeline abierto")).toBeNull();
    expect(document.querySelector("[data-board]")).toBeNull();
  });
  it("V4: «Tu pipeline» with no eyebrow, and the conclusion as lede when there is data", async () => {
    h.tables.deals = [{ id: "d1", name: "Norte · Piloto", stage: "discovery", amount: 10 }];
    show(Deals);
    await screen.findByText("Norte · Piloto");
    expect(heading()).toHaveTextContent("Tu pipeline");
    expect(screen.getByText(/abiertos en 1 deal/)).toBeInTheDocument();
    noEyebrow("Pipeline");
  });
  it("with a deal there is no illustration", async () => {
    h.tables.deals = [{ id: "d1", name: "Norte · Piloto", stage: "discovery", amount: 10 }];
    show(Deals);
    expect(await screen.findByText("Norte · Piloto")).toBeInTheDocument();
    expect(document.querySelector("[data-illustration]")).toBeNull();
  });
});

describe("V2: Sugerencias", () => {
  it("is «Tus sugerencias» with no eyebrow, and never says «Estás al día» in the header", () => {
    show(Inbox);
    expect(heading()).toHaveTextContent("Tus sugerencias");
    noEyebrow("Sugerencias");
    expect(screen.queryByText("Estás al día")).toBeNull();
  });
  it("with something waiting the conclusion goes below the h1", () => {
    h.queue = { items: [{ priority: 1, kind: "approval" }], failed: [] };
    show(Inbox);
    expect(heading()).toHaveTextContent("Tus sugerencias");
    expect(screen.getByText("1 espera tu decisión, 1 urgente")).toBeInTheDocument();
  });
});
