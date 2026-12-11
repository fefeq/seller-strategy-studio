// specs/onboarding-v2 · the one review: T5–T11, T13–T15, T21(b), T22 at component level. A fictitious company; the
// database and the server functions are replaced by recorders.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SetupProposal } from "@/lib/setup-extraction";
import type { BlockId, BlockState } from "@/lib/onboarding";

type Item = { tool: string; args: Record<string, unknown> };

const state = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  tables: {} as Record<string, unknown[]>,
  apply: vi.fn(),
  undo: vi.fn(async () => ({ undone: 1, failed: 0 })),
  toastError: vi.fn(),
  hold: false,
}));

vi.mock("sonner", () => ({
  toast: { error: state.toastError, warning: vi.fn(), success: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        then: (resolve: (r: unknown) => void) => {
          if (!state.hold) resolve({ data: state.tables[table] ?? [], error: null });
        },
      };
      return q;
    },
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      roles: state.roles,
      user: { id: "user-a" },
      currentOrg: { org_id: "org-a", currency: "EUR" },
    },
  }),
}));
vi.mock("@/hooks/use-setup", () => ({
  useSetup: () => ({
    data: { data: { positioning: null, segments: [], currency: "EUR" } },
    isFetching: false,
    error: null,
  }),
}));
vi.mock("@/hooks/use-unsaved-guard", () => ({ useUnsavedGuard: () => {} }));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/agent.functions", () => ({
  applySetupItems: (a: unknown) => state.apply(a),
  undoSetupItems: () => state.undo(),
}));
vi.mock("@/lib/onboarding.functions", () => ({ redoOnboardingBlock: vi.fn() }));

import { BlocksStep, NO_PRICE_ROLE } from "./blocks";

const segment = (name: string, win: number | null) => ({
  name,
  notes: null,
  acv_min: null,
  acv_max: null,
  motion: "plg",
  win_rate_target: win,
  ae_quota: null,
});

function proposal(over: Partial<SetupProposal> = {}): SetupProposal {
  return {
    summary: "s",
    currency: null,
    quarter_quota: null,
    positioning: {},
    segments: [],
    icps: [],
    pillars: [],
    target_accounts: [],
    products: [],
    questions: [],
    basis: [{ block: "segments", level: "inferred", source: "Web · precios" }],
    ...over,
  } as SetupProposal;
}

const fourSegments = () =>
  proposal({
    segments: [segment("Uno", 20), segment("Dos", 30), segment("Tres", 40), segment("Cuatro", 50)],
  });

type Status = Partial<Record<BlockId, BlockState>>;

function show(p: SetupProposal, status: Status = {}) {
  const saved: Status[] = [];
  const done = vi.fn();
  const client = new QueryClient();
  const view = (s: Status) => (
    <QueryClientProvider client={client}>
      <BlocksStep
        proposal={p}
        opinions={[]}
        archetype={null}
        status={s}
        onStatus={async (next) => {
          saved.push(next);
          r.rerender(view(next));
          return true;
        }}
        onDone={done}
        sources={["Web · https://ficticia.example", "precios-2026.pdf"]}
        statuses={[
          { name: "precios-2026.pdf", kind: "storage", state: "unread", read: 0, total: 0 },
        ]}
        frame={(title, children) => (
          <>
            <h1>{title}</h1>
            {children}
          </>
        )}
      />
    </QueryClientProvider>
  );
  const r = render(view(status));
  return { saved, done };
}

const sent = (): Item[] =>
  state.apply.mock.calls.flatMap((c) => (c[0] as { data: { items: Item[] } }).data.items);
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const check = (name: string) => screen.getByRole("checkbox", { name });
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const withQuota = () => {
  state.tables.quotas = [{ amount: 1000 }];
};

beforeEach(() => {
  state.roles = ["owner"];
  state.tables = {};
  state.hold = false;
  state.undo.mockClear();
  state.toastError.mockClear();
  state.apply.mockReset();
  state.apply.mockImplementation(async ({ data }: { data: { items: Item[] } }) =>
    data.items.map((_, i) => ({ ok: true, undo: { table: "segments", id: String(i) } })),
  );
});
afterEach(cleanup);

describe("what is read, inside its block", () => {
  it("T6: a skeleton while loading, never an amount", () => {
    state.hold = true;
    show(fourSegments());
    expect(screen.getByText("Cargando tu propuesta…")).toBeTruthy();
    expect(document.body.textContent).not.toContain("€");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("T5, T6: the sources line, and each finding with its level and source or the lack of one", async () => {
    withQuota();
    show(fourSegments());
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    expect(screen.getByText("Leí 1 de 2 fuentes. No pude leer precios-2026.pdf.")).toBeTruthy();
    expect(screen.getAllByText("Deducido · Fuente: Web · precios").length).toBeGreaterThan(0);
    cleanup();
    show({ ...fourSegments(), basis: [] } as SetupProposal);
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    expect(screen.getAllByText("Supuesto · Sin fuente atribuida").length).toBeGreaterThan(0);
  });

  it("T9: a segment without ACV says «sin dato», never «?»", async () => {
    withQuota();
    show(fourSegments());
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    expect(screen.getAllByText(/ACV sin dato/).length).toBe(4);
    expect(document.body.textContent).not.toMatch(/\?|0 €/);
  });
});

describe("approving", () => {
  it("T7: only the marked points are saved, the row says how many, and the Owner can undo", async () => {
    withQuota();
    const { saved } = show({
      ...fourSegments(),
      pillars: [{ title: "Menos huecos", pain: "Citas perdidas", message: null, proof: null }],
    } as SetupProposal);
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    fireEvent.click(check("Tres"));
    fireEvent.click(check("Cuatro"));
    expect(screen.getByText("Se guardan 2 de 4")).toBeTruthy();
    fireEvent.click(button("Aprobar 2 y seguir"));
    await screen.findByRole("heading", { name: "Mensajes" });
    expect(sent().map((i) => i.args.name)).toEqual(["Uno", "Dos"]);
    expect(saved.at(-1)!.segments).toMatchObject({ status: "approved", count: 2 });
    expect(screen.getByText("Aprobado · 2 puntos")).toBeTruthy();
    fireEvent.click(button("Deshacer"));
    await waitFor(() => expect(state.undo).toHaveBeenCalledTimes(1));
  });

  it("T7: someone who is not Owner is told who can undo", async () => {
    state.roles = ["sales_leader"];
    withQuota();
    show(fourSegments(), {
      segments: { status: "approved", at: "x", undo: [{ table: "segments", id: "1" }], count: 4 },
    } as Status);
    await screen.findByText("Deshacer lo puede hacer el Owner.");
    expect(screen.queryByRole("button", { name: "Deshacer" })).toBeNull();
  });

  it("an undo that could not delete everything says so and the block stays approved", async () => {
    withQuota();
    state.undo.mockResolvedValueOnce({ undone: 1, failed: 2 });
    const { saved } = show(fourSegments(), {
      segments: { status: "approved", at: "x", undo: [{ table: "segments", id: "1" }], count: 4 },
    } as Status);
    fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(state.toastError).toHaveBeenCalledTimes(1));
    expect(state.toastError.mock.calls[0]![0]).toContain("2 sin borrar");
    expect(saved).toEqual([]);
    expect(screen.getByText("Aprobado · 4 puntos")).toBeTruthy();
  });

  it("T8: nothing marked disables approving; skipping writes nothing and can be reopened", async () => {
    withQuota();
    const { done } = show(
      proposal({ segments: [segment("Uno", 20)] as SetupProposal["segments"] }),
    );
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    fireEvent.click(check("Uno"));
    expect(button("Aprobar y ver tu pipeline").disabled).toBe(true);
    expect(screen.getByText("Marca al menos un punto o salta el bloque")).toBeTruthy();
    fireEvent.click(button("Saltar por ahora"));
    await screen.findByText("Saltado");
    expect(state.apply).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    fireEvent.click(button("Revisarlo ahora"));
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
  });

  it("T22: a double click saves the block once", async () => {
    withQuota();
    state.apply.mockImplementation(() => new Promise(() => {}));
    show(fourSegments());
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    const go = button("Aprobar 4 y ver tu pipeline");
    fireEvent.click(go);
    fireEvent.click(go);
    expect(state.apply).toHaveBeenCalledTimes(1);
  });

  it("T21: coming back with a block approved opens the first pending one", async () => {
    show(fourSegments(), { segments: { status: "approved", at: "x", count: 4 } } as Status);
    await screen.findByRole("heading", { name: "Objetivos y cuota" });
    expect(screen.getByText("Aprobado · 4 puntos")).toBeTruthy();
  });
});

describe("what no source gave", () => {
  it("T14: the quota typed in the review is saved as the person's own, only above 0", async () => {
    show(proposal());
    await screen.findByRole("heading", { name: "Objetivos y cuota" });
    const field = /^Cuota del trimestre \(EUR\)/;
    for (const empty of ["", "0"]) {
      type(field, empty);
      expect(button("Aprobar y ver tu pipeline").disabled).toBe(true);
    }
    type(field, "100.000");
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent()).toEqual([{ tool: "set_quota", args: { amount: 100000 } }]);
  });

  it("T15: a win rate takes more than 0 and up to 100; an existing segment changes only that", async () => {
    withQuota();
    state.tables.segments = [{ id: "s-old", name: "Antiguo", win_rate_target: null }];
    show(proposal({ segments: [segment("Nuevo", null)] as SetupProposal["segments"] }));
    await screen.findByRole("heading", { name: "Segmentos y benchmarks" });
    for (const bad of ["0", "101"]) {
      type("Win rate (%) · Nuevo", bad);
      expect(screen.getByText("Se guardan 0 de 2 · 2 esperan su win rate")).toBeTruthy();
    }
    type("Win rate (%) · Nuevo", "25");
    type("Win rate (%) · Antiguo", "40");
    fireEvent.click(button("Aprobar 2 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent()[0]!.args).toMatchObject({ name: "Nuevo", win_rate_target: 25 });
    expect(sent()[1]!.args).toEqual({ segment_id: "s-old", name: "Antiguo", win_rate_target: 40 });
  });

  it("T11: a product without price is not sent; with a price and its period it is", async () => {
    withQuota();
    const product = (name: string, price: number | null) => ({
      name,
      description: null,
      price,
      billing: price ? ("monthly" as const) : null,
      source: null,
    });
    show(proposal({ products: [product("Plan Pro", 49), product("Plan Extra", null)] }));
    await screen.findByRole("heading", { name: "Productos" });
    expect(screen.getByText(/^Se guardan 1 de 2 · /)).toBeTruthy();
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent().map((i) => i.args.name)).toEqual(["Plan Pro"]);
    cleanup();
    state.apply.mockClear();
    show(proposal({ products: [product("Plan Extra", null)] }));
    await screen.findByRole("heading", { name: "Productos" });
    type("Cobro · Plan Extra", "annual");
    type("Precio (EUR) · Plan Extra", "-5");
    expect(button("Aprobar y ver tu pipeline").disabled).toBe(true);
    expect(screen.getByLabelText("Precio (EUR) · Plan Extra")).toHaveAttribute("aria-invalid");
    type("Precio (EUR) · Plan Extra", "99");
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent()[0]!.args).toMatchObject({ price: 99, billing: "annual" });
  });

  it("F-010 (specs/uat-fede-1): a free plan is created with price 0; an empty price is still not sent", async () => {
    withQuota();
    show(
      proposal({
        products: [
          { name: "Plan Gratis", description: null, price: null, billing: null, source: null },
        ],
      }),
    );
    await screen.findByRole("heading", { name: "Productos" });
    type("Cobro · Plan Gratis", "monthly");
    expect(button("Aprobar y ver tu pipeline").disabled).toBe(true);
    type("Precio (EUR) · Plan Gratis", "0");
    expect(screen.getByLabelText("Precio (EUR) · Plan Gratis")).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText(/Mayor que 0/)).toBeNull();
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent()).toEqual([
      {
        tool: "upsert_product",
        args: expect.objectContaining({ name: "Plan Gratis", price: 0, billing: "monthly" }),
      },
    ]);
  });

  it("T13 / CA12: a role without price permission sees Productos closed and it does not hold the end", async () => {
    state.roles = ["ae"];
    withQuota();
    show(
      proposal({
        products: [
          { name: "Plan Pro", description: null, price: 49, billing: "monthly", source: null },
        ],
      }),
    );
    await screen.findByText(NO_PRICE_ROLE);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Aprobar/ })).toBeNull();
    expect(button("Ver tu pipeline")).toBeTruthy();
  });
});

describe("currency", () => {
  it("T10: a proposal in another currency asks which one before approving and converts nothing", async () => {
    show(proposal({ currency: "USD", quarter_quota: 30000 }), {
      company: { status: "skipped", at: "x" },
    } as Status);
    await screen.findByRole("heading", { name: "Objetivos y cuota" });
    expect(button("Aprobar 1 y ver tu pipeline").disabled).toBe(true);
    expect(screen.getByText("Confirma la moneda para aprobar")).toBeTruthy();
    type("Moneda de los importes", "USD");
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.apply).toHaveBeenCalledTimes(2));
    expect(sent()).toEqual([
      { tool: "set_quota", args: { amount: 30000 } },
      { tool: "set_currency", args: { currency: "USD" } },
    ]);
  });

  it("when nothing could be saved the company currency is not changed", async () => {
    state.apply.mockResolvedValue([{ ok: false, error: "sin permiso" }]);
    const { saved } = show(proposal({ currency: "USD", quarter_quota: 30000 }), {
      company: { status: "skipped", at: "x" },
    } as Status);
    await screen.findByRole("heading", { name: "Objetivos y cuota" });
    type("Moneda de los importes", "USD");
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(state.toastError).toHaveBeenCalledTimes(1));
    expect(sent().map((i) => i.tool)).toEqual(["set_quota"]);
    expect(saved).toEqual([]);
  });

  it("saved but the currency could not be changed: it warns and the block is approved", async () => {
    state.apply
      .mockResolvedValueOnce([{ ok: true }])
      .mockResolvedValueOnce([{ ok: false, error: "sin permiso" }]);
    const { saved } = show(proposal({ currency: "USD", quarter_quota: 30000 }), {
      company: { status: "skipped", at: "x" },
    } as Status);
    await screen.findByRole("heading", { name: "Objetivos y cuota" });
    type("Moneda de los importes", "USD");
    fireEvent.click(button("Aprobar 1 y ver tu pipeline"));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(state.toastError.mock.calls[0]![0]).toContain("no pude cambiar la moneda");
    expect(saved[0]!.goals).toMatchObject({ status: "approved" });
  });
});

describe("F-008 / F-009 (specs/uat-fede-1): the positioning point", () => {
  const long =
    "Agenda online para clínicas ficticias que quieren llenar sus huecos sin llamar a cada paciente (hipótesis)";

  it("reads «Campo: valor» one per line, and «Editar» opens every field whole in a text box that saves", async () => {
    withQuota();
    show(
      proposal({
        positioning: {
          one_liner: long,
          target_customer: "clínicas pequeñas (hipótesis)",
          best_customers: "Clínicas pequeñas",
        } as SetupProposal["positioning"],
        basis: [],
      }),
    );
    await screen.findByRole("heading", { name: "Posicionamiento" });
    const fields = screen.getByLabelText("Campos del posicionamiento");
    expect(fields.querySelectorAll("dt")).toHaveLength(2);
    expect(fields.textContent).toContain("Cliente objetivo:");
    expect(fields.textContent).not.toContain("Mejores clientes");
    // The title of the point is short: the long one-liner never sits under the button.
    expect(button("Editar Posicionamiento propuesto").className).toContain("shrink-0");
    fireEvent.click(button("Editar Posicionamiento propuesto"));
    const box = screen.getByLabelText("Frase de una línea");
    expect(box.tagName).toBe("TEXTAREA");
    expect((box as HTMLTextAreaElement).value).toBe(long);
    fireEvent.change(box, { target: { value: "Agenda online para clínicas" } });
    fireEvent.blur(box);
    fireEvent.click(button(/^Aprobar 1/));
    await waitFor(() => expect(state.apply).toHaveBeenCalled());
    expect(sent()[0]!.args).toEqual({
      fields: {
        one_liner: "Agenda online para clínicas",
        target_customer: "clínicas pequeñas (hipótesis)",
      },
    });
  });
});
