// specs/ui-amigable D19 (P12): the header of Pipeline is one primary and «Más acciones»; the settings open from the menu.
// «-» so the router ignores it. Fictional data.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({ deals: [] as Record<string, unknown>[], mobile: false }));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown, r?: (e: unknown) => unknown) =>
                Promise.resolve({
                  data: table === "deals" ? h.deals.slice() : [],
                  error: null,
                }).then(f, r)
            : () => chain(table),
      },
    );
  return {
    supabase: {
      from: (t: string) => chain(t),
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
  useRouterState: ({ select }: { select: (r: unknown) => unknown }) =>
    select({ location: { pathname: "/deals" } }),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [k: string]: unknown }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ docked: false }) }));
vi.mock("@/components/company-logo", () => ({ CompanyLogo: () => null }));
vi.mock("@/components/board-dnd", () => ({
  BoardDnd: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DragCard: ({ children }: { children: (d: object) => ReactNode }) => (
    <div>{children({ dragging: false })}</div>
  ),
  DropColumn: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/stage-settings", () => ({
  StageSettings: ({ open }: { open?: boolean }) => (open ? <p>diálogo etapas</p> : null),
  useStages: () => ({
    stages: [{ key: "discovery", label: "Discovery", probability: 10, position: 0 }],
  }),
}));
vi.mock("@/components/stale-settings", () => ({
  StaleSettings: ({ open }: { open?: boolean }) => (open ? <p>diálogo umbral</p> : null),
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

import { Route } from "./deals";

function show() {
  const C = (Route.options as unknown as { component: () => React.JSX.Element }).component;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <C />
    </QueryClientProvider>,
  );
}
const openMenu = () =>
  fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones" }), { key: "Enter" });
const header = () => screen.getByRole("heading", { level: 1 }).parentElement!.nextElementSibling!;

beforeEach(() => {
  h.deals = [{ id: "d1", name: "Norte · Piloto", stage: "discovery", amount: 10 }];
});
afterEach(cleanup);

describe("P12: header of Pipeline", () => {
  it("shows only «Más acciones» and «Nuevo deal»; the three settings are not buttons of the header", async () => {
    show();
    await screen.findByText("Norte · Piloto");
    const names = Array.from(header().querySelectorAll("button, a")).map((b) => b.textContent);
    expect(names).toEqual(["Más acciones", "Nuevo deal"]);
  });

  it("«Más acciones» is a ghost button and on a phone everything stays in one row", async () => {
    show();
    await screen.findByText("Norte · Piloto");
    const more = screen.getByRole("button", { name: "Más acciones" });
    expect(more.className).not.toContain("border-input");
    expect(more.querySelector("svg.lucide-chevron-down")).toBeTruthy();
    expect(header().className).toContain("max-md:w-full");
    expect(screen.getByRole("button", { name: "Nuevo deal" }).parentElement!.className).toContain(
      "order-first",
    );
  });

  it("the menu lists the threshold, the stages and the leads connection", async () => {
    show();
    await screen.findByText("Norte · Piloto");
    openMenu();
    expect(screen.getByRole("menuitem", { name: "Umbral de enfriado" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Etapas" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Conectar leads reales" })).toHaveAttribute(
      "href",
      "/leads/entrada",
    );
  });

  it("choosing an item opens its dialog", async () => {
    show();
    await screen.findByText("Norte · Piloto");
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Etapas" }));
    expect(screen.getByText("diálogo etapas")).toBeTruthy();
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Umbral de enfriado" }));
    expect(screen.getByText("diálogo umbral")).toBeTruthy();
  });

  it("with no deals the only «Nuevo deal» is in the empty state", async () => {
    h.deals = [];
    show();
    expect(await screen.findByText("Aún no hay deals")).toBeTruthy();
    expect(Array.from(header().querySelectorAll("button")).map((b) => b.textContent)).toEqual([
      "Más acciones",
    ]);
  });
});
