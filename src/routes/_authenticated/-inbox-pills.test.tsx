// specs/ui-amigable D19 (X9): «Para mí | Equipo» in Sugerencias are filter pills with aria-pressed, not tabs.
// «-» so the router ignores it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => vi.fn(),
  }),
  useRouterState: ({ select }: { select: (r: unknown) => unknown }) =>
    select({ location: { pathname: "/inbox" } }),
}));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: ["owner"] } }) }));
vi.mock("@/components/background", () => ({ useJob: () => ({ running: false, start: vi.fn() }) }));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/hooks/use-decision-queue", () => ({
  useDecisionQueue: () => ({ data: { items: [], failed: [] }, isError: false }),
}));
vi.mock("@/components/queue/queue-view", () => ({
  PartialErrorStrip: () => null,
  QueueView: () => <p>lista para mí</p>,
}));
vi.mock("@/components/strategy-execute", () => ({ AppliedChanges: () => <p>aplicados</p> }));
vi.mock("@/components/suggestion-board", () => ({ SuggestionBoard: () => <p>tablero equipo</p> }));
// specs/sugerencia-resultado: «¿Cómo salió?» and the local migration have their own tests.
vi.mock("@/components/outcomes/how-did-it-go", () => ({ HowDidItGo: () => null }));
vi.mock("@/components/outcomes/use-local-outcome-migration", () => ({
  useLocalOutcomeMigration: () => undefined,
}));

import { Route } from "./inbox";

function show() {
  const C = (Route.options as unknown as { component: () => React.JSX.Element }).component;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <C />
    </QueryClientProvider>,
  );
}
const pill = (name: string) => screen.getByRole("button", { name });
afterEach(cleanup);

describe("Sugerencias: «Para mí | Equipo» as pills", () => {
  it("there are no tabs; «Para mí» is pressed and shows its list", () => {
    show();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByRole("group", { name: "Sugerencias de" })).toBeTruthy();
    expect(pill("Para mí").getAttribute("aria-pressed")).toBe("true");
    expect(pill("Equipo").getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("lista para mí")).toBeTruthy();
    expect(screen.getByText("aplicados")).toBeTruthy();
    expect(screen.queryByText("tablero equipo")).toBeNull();
  });

  it("pressing «Equipo» swaps the content; pressing the active one again keeps it", () => {
    show();
    fireEvent.click(pill("Equipo"));
    expect(pill("Equipo").getAttribute("aria-pressed")).toBe("true");
    expect(pill("Para mí").getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("tablero equipo")).toBeTruthy();
    expect(screen.queryByText("lista para mí")).toBeNull();
    fireEvent.click(pill("Equipo"));
    expect(pill("Equipo").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("tablero equipo")).toBeTruthy();
    fireEvent.click(pill("Para mí"));
    expect(screen.getByText("lista para mí")).toBeTruthy();
  });
});
