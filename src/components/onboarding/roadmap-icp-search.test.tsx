// specs/arreglos-auditoria · F-004: «Buscar empresas por ICP ahora» searches inside the onboarding step (it never
// sends the person to another screen) and closing it leaves them on the same step.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
  useSearch: () => ({}),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    data:
      queryKey[0] === "first-number"
        ? { quota: 1000, segments: [{ name: "Ficticio", win_rate_target: 25 }] }
        : [],
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u" }, currentOrg: { org_id: "o" } } }),
  useCurrency: () => ({ money: String, symbol: "€", currency: "EUR" }),
}));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: { status: { pct: 40 } } }) }));
vi.mock("@/components/entity-combobox", () => ({ useAccountOptions: () => ({ data: [] }) }));
vi.mock("@/components/parallel", () => ({ IcpListButton: () => null }));
vi.mock("@/components/background", () => ({
  useJob: () => ({ job: null, running: false, start: vi.fn(), cancel: vi.fn() }),
  JobProgress: () => null,
}));

import { PipelineStep } from "./pipeline";

afterEach(cleanup);

describe("PipelineStep: ICP search (F-004)", () => {
  it("opens the search in place, without linking to another screen, and closes back to the step", () => {
    render(<PipelineStep diagnosis={null} />);
    expect(screen.queryByRole("link", { name: "Buscar empresas por ICP ahora" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Buscar empresas por ICP ahora" }));
    expect(screen.getByRole("button", { name: "Buscar empresas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /close|cerrar/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Te toca a ti")).toBeInTheDocument();
  });
});
