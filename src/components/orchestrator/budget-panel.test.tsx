// @vitest-environment jsdom
// The spend panel in Conexiones: G-005 (CA5, estimates apart) and P-031/P-032 (CA8). Fictional data, no network.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ status: vi.fn(), upsert: vi.fn(), roles: ["owner"] }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => h.status,
}));
vi.mock("@/lib/orchestrator.functions", () => ({ orchestratorStatus: {} }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ upsert: h.upsert }) },
}));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: h.roles } }) }));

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
  h.upsert.mockReset().mockResolvedValue({ error: null });
  h.roles = ["owner"];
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

// tope-ia-usd D5, CA7 and CA8: «IA este mes», in USD, apart from the EUR limit.
const AI = {
  spent: 3.2,
  limit: 10 as number | null,
  unknown: 0,
  pct: 0.32,
  warn: false,
  paused: false,
  readFailed: false,
};
const withAi = (ai: Partial<typeof AI>) =>
  h.status.mockResolvedValue({ ...STATUS, ai: { ...AI, ...ai } });

describe("AI this month, in USD", () => {
  it("shows what was spent, the cap, the share and the state, without converting", async () => {
    withAi({});
    show();
    expect(await screen.findByText("IA este mes")).toBeTruthy();
    expect(screen.getByText("US$ 3,20")).toBeTruthy();
    expect(screen.getByText("de US$ 10,00 · 32 % · Dentro del tope")).toBeTruthy();
    expect(screen.queryByText(/sin dato de costo/)).toBeNull();
  });

  it("says how many calls have no cost, so the total is incomplete", async () => {
    withAi({ unknown: 4 });
    show();
    expect(
      await screen.findByText("4 llamadas sin dato de costo: no suman. Total incompleto."),
    ).toBeTruthy();
  });

  it("without a cap it says nothing will stop", async () => {
    withAi({ limit: null, pct: 0, spent: 0.004 });
    show();
    expect(await screen.findByText("Sin tope: no habrá avisos ni pausa")).toBeTruthy();
    expect(screen.getByText("menos de US$ 0,01")).toBeTruthy();
  });

  it("warns at 80 % and explains the pause: only automatic AI waits", async () => {
    withAi({ warn: true, pct: 0.85 });
    const first = show();
    expect((await screen.findByRole("alert")).textContent).toMatch(/80 % del tope de IA/);
    first.unmount();
    withAi({ warn: true, paused: true, pct: 1.1, spent: 11 });
    show();
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /La IA automática está en pausa; lo que pides tú sigue funcionando/,
    );
  });

  // D9: with automatic AI paused, Nokko does not learn from the chat; the panel says it.
  it("says memory is paused only when automatic AI is", async () => {
    withAi({ paused: true, warn: true, pct: 1.1, spent: 11 });
    const first = show();
    expect(await screen.findByText(/Memoria en pausa/)).toBeTruthy();
    first.unmount();
    withAi({ warn: true, pct: 0.85 });
    show();
    expect(await screen.findByText("IA este mes")).toBeTruthy();
    expect(screen.queryByText(/Memoria en pausa/)).toBeNull();
  });

  it("the Owner saves the cap in US$ without touching the EUR limit", async () => {
    withAi({});
    show();
    const input = await screen.findByLabelText("Tope mensual de IA en US$");
    expect(input.parentElement?.textContent).toContain("US$");
    fireEvent.change(input, { target: { value: "12,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar tope de IA" }));
    await vi.waitFor(() => expect(h.upsert).toHaveBeenCalled());
    expect(h.upsert.mock.calls[0]![0]).toEqual({
      ai_monthly_limit_usd: 12.5,
      updated_at: expect.any(String),
    });
  });

  // tope-puesta-en-marcha D11: «1.500» could be fifteen hundred or one and a half, so it is not saved.
  it("refuses an amount with a thousands separator", async () => {
    withAi({});
    show();
    const input = await screen.findByLabelText("Tope mensual de IA en US$");
    fireEvent.change(input, { target: { value: "1.500" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar tope de IA" }));
    expect(h.upsert).not.toHaveBeenCalled();
  });

  it("members see it and cannot change it", async () => {
    h.roles = ["ae"];
    withAi({});
    show();
    expect(await screen.findByText("US$ 3,20")).toBeTruthy();
    expect(screen.queryByLabelText("Tope mensual de IA en US$")).toBeNull();
    expect(screen.getAllByText("Solo el Owner puede cambiarlo.")).toHaveLength(2);
  });

  it("an unreadable AI spend says so and offers «Reintentar»; the rest stays", async () => {
    withAi({ readFailed: true, paused: true });
    show();
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /No se ha podido leer el gasto de IA/,
    );
    expect(screen.getByText("Gasto en integraciones este mes")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(screen.queryByText("US$ 0,00")).toBeNull();
  });
});

describe("CA6 · the pause notice says what to do, by role (P-048)", () => {
  const paused = { ...STATUS, paused: true, pct: 1, counted: 50 };
  it("Owner: a button takes them to the limit field", async () => {
    h.status.mockResolvedValue(paused);
    show();
    const btn = await screen.findByRole("button", { name: "Subir el límite" });
    fireEvent.click(btn);
    expect(document.activeElement).toBe(screen.getByLabelText("Límite mensual en euros"));
  });
  it("anyone else: asked to ask the Owner, no button", async () => {
    h.roles = ["sales_leader"];
    h.status.mockResolvedValue(paused);
    show();
    await screen.findByText(/Pídele al Owner que suba el límite/);
    expect(screen.queryByRole("button", { name: "Subir el límite" })).toBeNull();
  });
});
