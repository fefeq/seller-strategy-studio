// specs/ui-amigable capa 4 (E-4.6): Leads and Pipeline with no data show their illustrated piece and only that; with
// data, or while the read has not answered, no illustration. «-» so the router ignores it. Fictional data.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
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
  AutoEnrichSwitch: () => null,
  NewLead: () => <button>Nuevo lead</button>,
  SlaSettings: () => null,
}));
vi.mock("@/components/leads/lead-qualification", () => ({
  QualSettingsDialog: () => null,
  QualTag: () => null,
  QualifyPending: () => null,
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
});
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
  it("with a deal there is no illustration", async () => {
    h.tables.deals = [{ id: "d1", name: "Norte · Piloto", stage: "discovery", amount: 10 }];
    show(Deals);
    expect(await screen.findByText("Norte · Piloto")).toBeInTheDocument();
    expect(document.querySelector("[data-illustration]")).toBeNull();
  });
});
