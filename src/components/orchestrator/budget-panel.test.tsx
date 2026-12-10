// @vitest-environment jsdom
// The spend panel in Conexiones: G-005 (CA5, estimates apart) and P-031/P-032 (CA8). Fictional data, no network.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  counted: 0,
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

beforeEach(() => {
  h.status.mockReset().mockResolvedValue(STATUS);
});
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

describe("what the brake counts (D3)", () => {
  it("is said apart from what was spent, which never includes estimates", async () => {
    h.status.mockResolvedValue({
      ...STATUS,
      counted: 45,
      pct: 0.9,
      warn: true,
      estimates: { EUR: 45 },
      complete: false,
    });
    show();
    expect(
      await screen.findByText(
        "Para el tope: 45,00 € (incluye aprox.) de 50,00 € · 90 % · Cerca del límite",
      ),
    ).toBeTruthy();
    expect(screen.getByText("0,00 €")).toBeTruthy();
    expect(
      screen.getByText(/aprox\. 45,00 € estimados: no suman al gastado, sí cuentan/),
    ).toBeTruthy();
  });

  it("an estimate in another currency does not count", async () => {
    h.status.mockResolvedValue({ ...STATUS, estimates: { USD: 3 }, complete: false });
    show();
    expect(
      await screen.findByText(/3,00 USD estimados: no suman al gastado ni cuentan/),
    ).toBeTruthy();
    expect(screen.queryByText(/Para el tope/)).toBeNull();
  });
});

describe("the panel never vanishes (CA8)", () => {
  it("a failed read shows an error with «Reintentar»", async () => {
    h.status.mockRejectedValueOnce(new Error("boom"));
    show();
    expect((await screen.findByRole("alert")).textContent).toMatch(/No se ha podido leer el gasto/);
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Gasto en integraciones este mes")).toBeTruthy();
    expect(h.status).toHaveBeenCalledTimes(2);
  });

  it("while it loads it says so", () => {
    h.status.mockReturnValue(new Promise(() => {}));
    show();
    expect(screen.getByRole("status").textContent).toMatch(/Leyendo el gasto del mes/);
  });

  it("an empty limit says there will be no warnings nor pause", async () => {
    h.status.mockResolvedValue({ ...STATUS, limit: null });
    show();
    expect(await screen.findByText("Sin límite: no habrá avisos ni pausa")).toBeTruthy();
  });

  it("the limit field shows «€»", async () => {
    show();
    const input = await screen.findByLabelText("Límite mensual en euros");
    expect(input.parentElement?.textContent).toContain("€");
  });

  it("a limit of 0 is explained as a pause, not as 100 % spent", async () => {
    h.status.mockResolvedValue({ ...STATUS, limit: 0, paused: true, warn: true, pct: 1 });
    show();
    expect((await screen.findByRole("alert")).textContent).toMatch(/El límite está en 0 €/);
  });
});
