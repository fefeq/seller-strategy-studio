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
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({ useCurrency: () => ({ money: String, symbol: "€" }) }));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: { status: { pct: 40 } } }) }));
vi.mock("@/components/entity-combobox", () => ({ useAccountOptions: () => ({ data: [] }) }));
vi.mock("@/components/parallel", () => ({ IcpListButton: () => null }));
vi.mock("@/components/background", () => ({
  useJob: () => ({ job: null, running: false, start: vi.fn(), cancel: vi.fn() }),
  JobProgress: () => null,
}));

import { RoadmapStep } from "./steps";

afterEach(cleanup);

describe("RoadmapStep: ICP search (F-004)", () => {
  it("opens the search in place, without linking to another screen, and closes back to the step", () => {
    render(<RoadmapStep diagnosis={null} />);
    expect(screen.queryByRole("link", { name: "Buscar empresas por ICP ahora" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Buscar empresas por ICP ahora" }));
    expect(screen.getByRole("button", { name: "Buscar empresas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /close|cerrar/i }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Te toca a ti")).toBeInTheDocument();
  });
});
