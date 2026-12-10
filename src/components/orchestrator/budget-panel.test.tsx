// @vitest-environment jsdom
// The spend panel in Conexiones: G-005 (CA5, estimates apart). Fictional data, no network.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ status: vi.fn() }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => h.status,
}));
vi.mock("@/lib/orchestrator.functions", () => ({ orchestratorStatus: {} }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: ["owner"] } }) }));

import { BudgetPanel } from "./budget-panel";

const STATUS = {
  connected: ["apollo"],
  spent: 0,
  limit: 50 as number | null,
  warn: false,
  paused: false,
  pct: 0,
  automatic: 0,
  automaticApprox: 0,
  byService: {},
  otherCurrencies: {},
  estimates: {},
  unknown: 0,
  complete: true,
};
const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BudgetPanel />
    </QueryClientProvider>,
  );

beforeEach(() => h.status.mockReset().mockResolvedValue(STATUS));
afterEach(cleanup);

describe("estimates in the panel (CA5)", () => {
  it("shows them apart as «aprox.» and marks the budget incomplete", async () => {
    h.status.mockResolvedValue({
      ...STATUS,
      estimates: { EUR: 0.12 },
      complete: false,
      byService: { apollo: { calls: 3, cost: 0, approx: 0.12, unknown: 0 } },
    });
    show();
    expect(
      await screen.findByText(/Aparte, aprox\. 0,12 € estimados: no suman al gastado/),
    ).toBeTruthy();
    expect(screen.getByText(/Presupuesto incompleto/)).toBeTruthy();
    expect(screen.getByText("0,00 € + aprox. 0,12 €")).toBeTruthy();
  });
});
