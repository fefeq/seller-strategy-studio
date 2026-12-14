// specs/arreglos-auditoria · P-008, P-009, P-012: Cuentas, Reparto and the account page tell loading, error, empty and
// «no results» apart; a failed read is never shown as empty. The name starts with «-» so the router ignores it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TableResult } from "@/test/table-db";

const results = vi.hoisted(() => ({}) as Record<string, TableResult>);
vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("@/test/table-db")).tableDb(results),
}));
const me = vi.hoisted(() => ({
  data: undefined as unknown,
  error: null as unknown,
  refetch: vi.fn(),
}));
vi.mock("@/hooks/use-me", () => ({
  meQuery: { queryKey: ["me"], queryFn: async () => null },
  useMe: () => me,
  useCurrency: () => ({ money: String, symbol: "€", currency: "EUR" }),
}));
vi.mock("@/hooks/use-team", () => ({ useTeam: () => ({ data: [] }) }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/orchestrator", () => ({ IcpCompaniesButton: () => null }));
vi.mock("@/components/parallel", () => ({
  EnrichTableButton: () => null,
  AccountReportTab: () => null,
}));
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select aria-label="campo" value={value} onChange={(e) => onValueChange(e.target.value)}>
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value }: { value: string }) => <option value={value}>{value}</option>,
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock("@/components/score", () => ({ ScoreDetail: () => null, ScoreBadge: () => null }));
vi.mock("@/components/web-research", () => ({ SignalsTab: () => null }));
vi.mock("@/components/drive", () => ({ AccountDriveTab: () => null }));
vi.mock("@/components/linkedin", () => ({ AccountJobs: () => null }));
vi.mock("@/components/posthog-panel", () => ({ ProductUsageCard: () => null }));
vi.mock("@/components/account/fit-fields", () => ({ FitFields: () => null }));
vi.mock("@/components/account/plan-tab", () => ({ PlanTab: () => null }));
vi.mock("@/components/account/stakeholders-tab", () => ({ StakeholdersTab: () => null }));
vi.mock("@/components/account/meetings-tab", () => ({ MeetingsTab: () => null }));
vi.mock("@/components/account/calls-deals-tabs", () => ({
  CallsTab: () => null,
  DealsTab: () => null,
}));
const createAccount = vi.hoisted(() => vi.fn());
vi.mock("@/lib/create-account", () => ({ createAccount }));
vi.mock("@/components/account-import", () => ({ AccountImport: () => null }));
vi.mock("@/components/quick-actions", () => ({ AccountQuickActions: () => null }));

import { Route as List } from "./accounts.index";
import { Route as Assignment } from "./accounts.assignment";
import { Route as Detail } from "./accounts.$id";

const BOOM: TableResult = { data: null, error: { message: "Failed to fetch" } };

function show(route: { options: { component?: unknown } }) {
  // specs/ui-amigable capa 4: Cuentas reads `?filtro=`; outside a router it reads none.
  vi.spyOn(List, "useSearch").mockReturnValue({} as never);
  const C = route.options.component as () => React.JSX.Element;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <C />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  me.data = { roles: ["owner"], user: { id: "u1" } };
  me.error = null;
  for (const k of Object.keys(results)) delete results[k];
});
afterEach(cleanup);

describe("P-012: Cuentas", () => {
  it("loading is not «no accounts»", () => {
    show(List);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText(/Aún no hay cuentas/)).toBeNull();
  });
  it("a failed read says so and offers a retry", async () => {
    results.accounts = BOOM;
    show(List);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText(/Aún no hay cuentas/)).toBeNull();
  });
  it("a search without results has its own message", async () => {
    results.accounts = { data: [{ id: "a1", name: "Acme", domain: "acme.test" }], error: null };
    show(List);
    await screen.findAllByText("Acme");
    fireEvent.change(screen.getByPlaceholderText("Buscar cuenta…"), { target: { value: "zzz" } });
    expect(screen.getByText(/Ninguna cuenta coincide con «zzz»/)).toBeInTheDocument();
    expect(screen.queryByText(/Aún no hay cuentas/)).toBeNull();
  });
});

describe("P-008: Reparto", () => {
  it("loading does not claim every account has an owner", () => {
    show(Assignment);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Todas las cuentas tienen responsable")).toBeNull();
  });
  it("a failed read is an error", async () => {
    results.accounts = BOOM;
    show(Assignment);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText("Todas las cuentas tienen responsable")).toBeNull();
  });
  it("with no accounts it says there is nothing to share out", async () => {
    show(Assignment);
    expect(await screen.findByText(/Todavía no hay cuentas/)).toBeInTheDocument();
    expect(screen.queryByText("Todas las cuentas tienen responsable")).toBeNull();
  });
});

describe("P-008: Reparto when the person cannot be read", () => {
  it("is an error with a retry, not an endless skeleton", () => {
    me.data = undefined;
    me.error = { message: "Failed to fetch" };
    show(Assignment);
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(me.refetch).toHaveBeenCalled();
  });
});

describe("P-056: Reparto sin rol", () => {
  it("dice a quién pedirlo y ofrece volver a Cuentas", async () => {
    me.data = { roles: ["ae"], user: { id: "u1" } };
    show(Assignment);
    expect(await screen.findByText(/Pídeselo al Owner o al Sales Leader/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Volver a Cuentas/ })).toBeInTheDocument();
  });
});

describe("P-009: account page", () => {
  beforeEach(() => {
    vi.spyOn(Detail, "useParams").mockReturnValue({ id: "a1" } as never);
    vi.spyOn(Detail, "useSearch").mockReturnValue({} as never);
  });
  it("an account that does not exist is not «Cargando…» forever", async () => {
    results.accounts = { data: null, error: null };
    show(Detail);
    expect(await screen.findByText(/Esta cuenta no existe/)).toBeInTheDocument();
  });
  it("a failed change of Salud is said out loud", async () => {
    const row = { id: "a1", name: "Acme", health: "green", tier: "B" };
    results.accounts = { data: row, error: null };
    show(Detail);
    const [health] = await screen.findAllByLabelText("campo");
    results.accounts = { data: null, error: { message: "denied", code: "42501" } };
    fireEvent.change(health!, { target: { value: "red" } });
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/rol/)));
  });
  it("a failed read offers a retry", async () => {
    results.accounts = BOOM;
    show(Detail);
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

describe("P-013: «Nueva cuenta»", () => {
  const open = async () => {
    results.accounts = { data: [{ id: "a1", name: "Acme", domain: "acme.test" }], error: null };
    show(List);
    await screen.findAllByText("Acme");
    fireEvent.click(screen.getByRole("button", { name: "Nueva cuenta" }));
    return {
      name: screen.getByLabelText("Nombre"),
      domain: screen.getByLabelText("Dominio"),
    };
  };
  beforeEach(() => createAccount.mockReset().mockResolvedValue({ id: "a2", error: null }));

  it("has labels, submits with Enter and cleans the domain", async () => {
    const f = await open();
    fireEvent.change(f.name, { target: { value: "  Globex " } });
    fireEvent.change(f.domain, { target: { value: "https://www.Globex.test/precios" } });
    fireEvent.submit(f.domain.closest("form")!);
    await waitFor(() => expect(createAccount).toHaveBeenCalled());
    expect(createAccount.mock.calls[0]![2]).toEqual({ name: "Globex", domain: "globex.test" });
  });
  it("a double click creates one account", async () => {
    const f = await open();
    fireEvent.change(f.name, { target: { value: "Globex" } });
    const button = screen.getByRole("button", { name: "Crear" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(createAccount).toHaveBeenCalled());
    expect(createAccount).toHaveBeenCalledTimes(1);
  });
  it("warns about the duplicate above the button", async () => {
    const f = await open();
    fireEvent.change(f.name, { target: { value: "Acme" } });
    const warning = screen.getByText(/ábrela en vez de crear otra/);
    const button = screen.getByRole("button", { name: "Crear" });
    expect(warning.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
  it("does not submit a domain it cannot read", async () => {
    const f = await open();
    fireEvent.change(f.name, { target: { value: "Globex" } });
    fireEvent.change(f.domain, { target: { value: "globex" } });
    fireEvent.submit(f.domain.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent(/dominio/i);
    expect(createAccount).not.toHaveBeenCalled();
  });
});
