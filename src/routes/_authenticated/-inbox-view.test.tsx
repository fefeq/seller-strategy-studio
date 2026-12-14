// specs/sugerencias-contexto CA2, review C7: every way to «what is pending» (menu, Inicio) lands on «Por decidir»;
// «Decididas» only with its URL. «-» so the router ignores it.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ search: {} as { vista?: "decididas" }, navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => h.search,
    useNavigate: () => h.navigate,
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
  QueueView: ({ view }: { view: string }) => <p>vista {view}</p>,
}));
vi.mock("@/components/strategy-execute", () => ({ AppliedChanges: () => null }));
vi.mock("@/components/suggestion-board", () => ({ SuggestionBoard: () => null }));
// specs/sugerencia-resultado: «¿Cómo salió?» and the local migration have their own tests.
vi.mock("@/components/outcomes/how-did-it-go", () => ({ HowDidItGo: () => null }));
vi.mock("@/components/outcomes/use-local-outcome-migration", () => ({
  useLocalOutcomeMigration: () => undefined,
}));

import { Route } from "./inbox";

function show() {
  const C = (Route.options as unknown as { component: () => React.JSX.Element }).component;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <C />
    </QueryClientProvider>,
  );
}
afterEach(cleanup);

describe("which view Sugerencias opens", () => {
  it("without «?vista» it is what waits, even after having looked at «Decididas»", () => {
    localStorage.setItem("nokko-view-inbox", "decididas");
    h.search = {};
    show();
    expect(screen.getByText("vista pending")).toBeInTheDocument();
    expect(h.navigate).not.toHaveBeenCalled();
  });
  it("«?vista=decididas» opens it, so reload and back keep it", () => {
    h.search = { vista: "decididas" };
    show();
    expect(screen.getByText("vista decided")).toBeInTheDocument();
  });
});
