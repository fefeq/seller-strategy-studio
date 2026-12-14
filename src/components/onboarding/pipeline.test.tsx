// specs/onboarding-v2 CA7, CA8 · T16, T19: «El pipeline que necesitas» shows its account, says «sin dato» instead of
// a made-up figure, offers one main and one secondary action, and writes nothing. A fictitious company.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorText } from "@/lib/errors";
import { formatMoney } from "@/lib/money";

const state = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  roles: [] as string[],
  status: vi.fn(),
  upsert: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => ({
  // The only write this step may do is the AI cap (specs/tope-puesta-en-marcha); any other one would throw.
  supabase: {
    from: (table: string) => {
      if (table === "org_budgets") return { upsert: state.upsert };
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        then: (resolve: (r: unknown) => void) =>
          resolve({ data: state.tables[table] ?? [], error: null }),
      };
      return q;
    },
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { user: { id: "user-a" }, currentOrg: { org_id: "org-a" }, roles: state.roles },
  }),
  useCurrency: () => ({ money: (n: number) => formatMoney(n, "EUR"), currency: "EUR" }),
}));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: undefined }) }));
vi.mock("@/components/orchestrator/icp-companies", () => ({
  IcpCompaniesButton: ({ label }: { label: string }) => <button>{label}</button>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, hash }: { children: ReactNode; to: string; hash?: string }) => (
    <a href={hash ? `${to}#${hash}` : to}>{children}</a>
  ),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => state.status,
}));
vi.mock("@/lib/orchestrator.functions", () => ({ orchestratorStatus: {} }));
vi.mock("sonner", () => ({ toast: state.toast }));

import { PipelineStep } from "./pipeline";

const ai = (limit: number | null, readFailed = false) => ({ ai: { limit, readFailed } });

beforeEach(() => {
  state.roles = [];
  state.status.mockReset().mockResolvedValue(ai(null));
  state.upsert.mockReset().mockResolvedValue({ error: null });
  state.toast.success.mockReset();
  state.toast.error.mockReset();
});
afterEach(cleanup);

function show(quota: number | null, segments: [string, number | null][]) {
  state.tables = {
    quotas: quota == null ? [] : [{ amount: quota }],
    segments: segments.map(([name, win_rate_target]) => ({
      name,
      win_rate_target,
      priority: null,
    })),
  };
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PipelineStep
        diagnosis={null}
        frame={(title, children, opts) => (
          <>
            <h1>{title}</h1>
            <p data-testid="lede">{opts?.lede}</p>
            {children}
          </>
        )}
      />
    </QueryClientProvider>,
  );
}

const eur = (n: number) => formatMoney(n, "EUR");
const heading = async () => {
  await screen.findByText(/^Cuota del trimestre/);
  // D19 (P1): the h1 names the step; the conclusion with the figure is the lede under it.
  expect(screen.getByRole("heading").textContent).toBe("El pipeline que necesitas");
  return screen.getByTestId("lede").textContent;
};

describe("PipelineStep", () => {
  it("T16: one segment, the figure with its account and its two actions", async () => {
    show(100000, [["Pymes", 25]]);
    expect(await heading()).toBe(`Necesitas ${eur(400000)} de pipeline este trimestre`);
    expect(screen.getByRole("listitem", { name: /^Pymes:/ }).getAttribute("aria-label")).toBe(
      `Pymes: ${eur(100000)} dividido por 25 % igual a ${eur(400000)}`,
    );
    expect(screen.getByRole("button", { name: "Buscar empresas por ICP ahora" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("link", { name: /^Completar tu/ })).toBeNull();
  });

  it("T19a: without quota it is «sin dato» and the main action is completing it", async () => {
    show(null, [["Pymes", 25]]);
    expect(await heading()).toBe("Pipeline necesario: sin dato");
    expect(screen.getByRole("link", { name: "Completar tu cuota" })).toHaveAttribute(
      "href",
      "/onboarding/completar",
    );
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.body.textContent).not.toContain(eur(0));
  });

  it("T19b: a segment without win rate says so and the other one calculates", async () => {
    show(100000, [
      ["Pymes", 25],
      ["Grandes", null],
    ]);
    expect(await heading()).toBe(`Necesitas ${eur(400000)} de pipeline este trimestre`);
    expect(screen.getByText("sin dato · falta su win rate")).toBeTruthy();
    // F-012 CA2: the market reference is never used here as a default.
    expect(document.body.textContent).not.toMatch(/19 %|45 %|Ebsta/);
  });
});

// specs/tope-puesta-en-marcha CA1–CA6, CA8: the Owner is asked for the monthly AI cap in US$.
describe("PipelineStep · AI cap", () => {
  const owner = () => {
    state.roles = ["owner"];
    show(100000, [["Pymes", 25]]);
  };
  const field = () =>
    screen.findByLabelText("Tope mensual de IA en US$") as Promise<HTMLInputElement>;
  const save = () => screen.getByRole("button", { name: /^(Guardar tope|Guardando…)$/ });
  const type = (input: HTMLElement, value: string) =>
    fireEvent.change(input, { target: { value } });
  const block = () => screen.queryByText("Tope mensual de IA");
  const text = () => document.body.textContent ?? "";

  it("T1: asks with an empty field, saves in US$ and turns into one line", async () => {
    let done: (r: unknown) => void = () => {};
    state.upsert.mockReturnValue(new Promise((r) => (done = r)));
    owner();
    const input = await field();
    expect(input.value).toBe("");
    expect(input.getAttribute("placeholder")).toBeNull();
    expect(save()).toBeDisabled();
    expect(text()).not.toMatch(/recomendad|sugerid/i);

    type(input, "20");
    state.status.mockResolvedValue(ai(20));
    fireEvent.click(save());
    expect(save()).toHaveTextContent("Guardando…");
    expect(save()).toBeDisabled();
    expect(input).toHaveAttribute("readonly");
    done({ error: null });

    const link = await screen.findByRole("link", { name: "Cambiarlo en Conexiones" });
    expect(link).toHaveAttribute("href", "/integrations#tope-ia");
    expect(link.closest("p")).toHaveTextContent(
      "Tope mensual de IA: US$ 20,00 · Cambiarlo en Conexiones",
    );
    expect(document.activeElement).toBe(link.closest("p"));
    expect(state.upsert).toHaveBeenCalledTimes(1);
    expect(state.upsert).toHaveBeenCalledWith(
      { ai_monthly_limit_usd: 20, updated_at: expect.any(String) },
      { onConflict: "org_id" },
    );
    expect(state.toast.success).toHaveBeenCalledWith("Tope mensual de IA: US$ 20,00.");
    expect(screen.queryByLabelText("Tope mensual de IA en US$")).toBeNull();
    // The cache shared with Gasto is invalidated, so it is read again.
    await waitFor(() => expect(state.status).toHaveBeenCalledTimes(2));
  });

  it("T2: 0 is valid, is explained while typing and leaves automatic AI paused", async () => {
    owner();
    const input = await field();
    const help = screen.getByText("Con 0 se pausa toda la IA automática.");
    expect(help.className).not.toContain("font-medium");
    type(input, "0");
    expect(help.className).toContain("font-medium");
    fireEvent.click(save());
    const link = await screen.findByRole("link", { name: "Cambiarlo en Conexiones" });
    expect(link.closest("p")).toHaveTextContent(
      "Tope mensual de IA: US$ 0,00 · la IA automática queda en pausa · Cambiarlo en Conexiones",
    );
    expect(state.upsert.mock.calls[0]![0]).toMatchObject({ ai_monthly_limit_usd: 0 });
  });

  it("T3: an invalid or ambiguous amount is said under the field and never written", async () => {
    owner();
    const input = await field();
    for (const [value, message] of [
      ["abc", "Escribe un importe en US$, por ejemplo 20."],
      ["-5", "Escribe un importe en US$, por ejemplo 20."],
      ["1.500", "Escribe el monto sin separador de miles, por ejemplo 1500."],
      ["1,500", "Escribe el monto sin separador de miles, por ejemplo 1500."],
    ] as const) {
      type(input, value);
      fireEvent.click(save());
      expect(screen.getByRole("alert")).toHaveTextContent(message);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", screen.getByRole("alert").id);
      expect(input.value).toBe(value);
    }
    type(input, "  ");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(save()).toBeDisabled();
    expect(state.upsert).not.toHaveBeenCalled();

    type(input, "12,5");
    fireEvent.click(save());
    await waitFor(() => expect(state.upsert).toHaveBeenCalled());
    expect(state.upsert.mock.calls[0]![0]).toMatchObject({ ai_monthly_limit_usd: 12.5 });
  });

  it("T4: «Seguir sin tope» writes nothing and says what it means", async () => {
    owner();
    await field();
    fireEvent.click(screen.getByRole("button", { name: "Seguir sin tope" }));
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent(
      "Sin tope, la IA automática no tiene freno. Puedes ponerlo cuando quieras en Conexiones.",
    );
    expect(document.activeElement).toBe(notice);
    expect(screen.getByRole("link", { name: "Conexiones" })).toHaveAttribute(
      "href",
      "/integrations#tope-ia",
    );
    expect(screen.queryByLabelText("Tope mensual de IA en US$")).toBeNull();
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toBeTruthy();
    expect(state.upsert).not.toHaveBeenCalled();
  });

  it("T5: a Sales Leader neither sees it nor triggers the read", async () => {
    state.roles = ["sales_leader"];
    show(100000, [["Pymes", 25]]);
    await heading();
    expect(block()).toBeNull();
    expect(state.status).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toBeTruthy();
  });

  it.each([
    ["while loading", () => state.status.mockReturnValue(new Promise(() => {}))],
    ["when the read fails", () => state.status.mockRejectedValue(new Error("boom"))],
    ["when the AI spend is unreadable", () => state.status.mockResolvedValue(ai(null, true))],
  ])("T6: nothing is shown %s and the step still closes", async (_, setup) => {
    setup();
    owner();
    await heading();
    await waitFor(() => expect(state.status).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(block()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toBeTruthy();
  });

  it("T7: a failed save says why and keeps the amount", async () => {
    state.upsert.mockResolvedValue({ error: { message: "Failed to fetch" } });
    owner();
    const input = await field();
    type(input, "20");
    fireEvent.click(save());
    await waitFor(() => expect(state.toast.error).toHaveBeenCalled());
    expect(state.toast.error.mock.calls[0]![0]).toBe(errorText({ message: "Failed to fetch" }));
    await waitFor(() => expect(save()).not.toBeDisabled());
    expect(input.value).toBe("20");
    expect(screen.queryByRole("link", { name: "Cambiarlo en Conexiones" })).toBeNull();
    expect(state.toast.success).not.toHaveBeenCalled();
  });

  it("T7b: a save that throws (network) also says why and keeps the amount", async () => {
    const failure = new TypeError("Failed to fetch");
    state.upsert.mockRejectedValue(failure);
    owner();
    const input = await field();
    type(input, "20");
    fireEvent.click(save());
    await waitFor(() => expect(state.toast.error).toHaveBeenCalledWith(errorText(failure)));
    await waitFor(() => expect(save()).not.toBeDisabled());
    expect(input.value).toBe("20");
    expect(screen.queryByRole("link", { name: "Cambiarlo en Conexiones" })).toBeNull();
    expect(state.toast.success).not.toHaveBeenCalled();
  });

  it("the saved line follows the refreshed read once it arrives", async () => {
    owner();
    const input = await field();
    type(input, "20");
    state.status.mockResolvedValue(ai(25));
    fireEvent.click(save());
    const link = await screen.findByRole("link", { name: "Cambiarlo en Conexiones" });
    await waitFor(() => expect(link.closest("p")).toHaveTextContent("US$ 25,00"));
  });

  it("T9: with a cap already saved it only says it, in US$", async () => {
    state.status.mockResolvedValue(ai(50));
    owner();
    const link = await screen.findByRole("link", { name: "Cambiarlo en Conexiones" });
    expect(link).toHaveAttribute("href", "/integrations#tope-ia");
    expect(link.closest("p")).toHaveTextContent(
      "Tope mensual de IA: US$ 50,00 · Cambiarlo en Conexiones",
    );
    expect(screen.queryByLabelText("Tope mensual de IA en US$")).toBeNull();
    expect(screen.queryByRole("button", { name: "Seguir sin tope" })).toBeNull();
    expect(link.closest("p")!.textContent).not.toContain("€");
    // It was there from the start: focus is not stolen.
    expect(document.activeElement).toBe(document.body);
  });
});
