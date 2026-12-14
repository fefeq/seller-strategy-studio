// SDD-20261109-metrics-strategy-no-estimates · U-4 · CA-9, CA-13, CA-14 in Modelos de venta: no example ACV (D12), the
// mean of the ranges marked «Estimado» (D13), the plan's «Payback real» equal to the table's whatever ACV is typed
// (D14a), the target-CAC scenario marked (D14b), each real row with its window, never «margen bruto 100%» nor a «—»
// for a missing ACV, CAC, payback or win rate. Fictional data, no network.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { expectDataMarks, expectNoBareDash } from "@/test/data-marks";
import { dealRow, segRow, type FakeDb } from "@/test/metrics-mocks";

const db = vi.hoisted((): FakeDb => ({ tables: {} }));
vi.mock("@/integrations/supabase/client", async () =>
  (await import("@/test/metrics-mocks")).fakeSupabaseModule(db),
);
vi.mock("@tanstack/react-router", async () =>
  (await import("@/test/metrics-mocks")).fakeRouterModule(),
);
vi.mock("@/hooks/use-me", async () => (await import("@/test/metrics-mocks")).fakeUseMeModule());
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn(), warning: vi.fn() } }));

import { Motions } from "@/components/strategy/motions";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-15T12:00:00Z"));
});
afterAll(() => vi.useRealTimers());

const pyme = segRow({
  id: "a",
  name: "Pyme",
  acv_min: 5000,
  acv_max: 20000,
  gross_margin_pct: 60,
  payback_months: 12,
  cac_target: 3000,
  win_rate_target: 25,
  ae_quota: 100000,
  motion: "inside",
  acquisition_motion: null,
  priority: 1,
  cycle_days: 60,
  sdr_per_ae: null,
  ae_per_se: null,
  notes: null,
});
const won = (amount: number, closed_at: string) =>
  dealRow({ segment_id: "a", amount, stage: "won", closed_at, created_at: "2026-09-01T10:00:00Z" });

const show = async (tables: Partial<FakeDb["tables"]>, client = new QueryClient()) => {
  db.tables = {
    segments: [],
    deals: [],
    cac_costs: [],
    segment_budget_quarters: [],
    ...tables,
  };
  const r = render(
    <QueryClientProvider client={client}>
      <Motions />
    </QueryClientProvider>,
  );
  await screen.findByText("Calculadora de estrategia GTM");
  return r;
};
const tile = (label: string) =>
  screen.getByText(label, { selector: "p.eyebrow" }).parentElement as HTMLElement;
const marksOf = (el: HTMLElement) =>
  [...el.querySelectorAll("[data-mark]")].map((m) => m.textContent);
const acvInput = () => screen.getByPlaceholderText("Escribe un ACV") as HTMLInputElement;
/** 50 000 is outside Pyme's range: choose the segment by hand, as a person would. */
const forcePyme = () =>
  fireEvent.change(screen.getByDisplayValue("Automático según ACV"), { target: { value: "a" } });
const basisReal = () =>
  fireEvent.change(screen.getByDisplayValue("Benchmarks objetivo del segmento"), {
    target: { value: "real" },
  });

describe("Modelos de venta (CA-9, CA-13, CA-14)", () => {
  it("D12: without deals or ranges the ACV stays empty and the calculator says «Sin dato · falta ACV»", async () => {
    const { container } = await show({});
    expect(acvInput().value).toBe("");
    expect(marksOf(container)).toContain("Sin dato · falta ACV");
    expect(container.textContent).not.toMatch(/20\.?000|valor de ejemplo/);
    expectDataMarks(container);
  });

  it("D13: with ranges and no deals, «Estimado · media de los rangos de tus segmentos»", async () => {
    const { container } = await show({ segments: [pyme] });
    await screen.findByText("Segmento · Pyme");
    expect(acvInput().value).toBe("12500");
    expect(marksOf(container)).toContain("Estimado · media de los rangos de tus segmentos");
  });

  it("D14a: with basis «real» the plan's «Payback real» is the table's, and a typed ACV does not move it", async () => {
    const { container } = await show({
      segments: [pyme],
      deals: [won(10000, "2026-10-20T10:00:00Z"), won(12000, "2026-11-02T10:00:00Z")],
      cac_costs: [{ segment_id: "a", channel: "Eventos", amount: 6000, period: "2026-Q4" }],
    });
    await screen.findByText("Segmento · Pyme");
    basisReal();
    // 3000 / (11 000 × 60 % / 12) = 5.45…
    expect(tile("Payback real").textContent).toContain("5,5 m");
    // the table's payback row (window «Últimos 4 trimestres») shows the same figure
    expect(container.textContent?.match(/5,5 m/g)?.length).toBe(2);
    forcePyme();
    fireEvent.change(acvInput(), { target: { value: "50000" } });
    expect(tile("Payback real").textContent).toContain("5,5 m");
    expect(marksOf(tile("Payback real"))).toEqual([]);
  });

  it("D14b: with basis «objetivo» the scenario is «Estimado · con el ACV de la calculadora y el CAC objetivo»", async () => {
    await show({
      segments: [pyme],
      deals: [won(10000, "2026-10-20T10:00:00Z"), won(12000, "2026-11-02T10:00:00Z")],
      cac_costs: [{ segment_id: "a", channel: "Eventos", amount: 6000, period: "2026-Q4" }],
    });
    await screen.findByText("Segmento · Pyme");
    forcePyme();
    fireEvent.change(acvInput(), { target: { value: "50000" } });
    const t = tile("Payback estimado");
    // 3000 / (50 000 × 60 % / 12) = 1.2
    expect(t.textContent).toContain("1,2 m");
    expect(marksOf(t)).toEqual(["Estimado · con el ACV de la calculadora y el CAC objetivo"]);
    expect(screen.getByText(/Dentro del payback objetivo de 12 meses/)).toBeTruthy();
  });

  it("no margin: no payback, no «Dentro/Fuera», never «margen bruto 100%»", async () => {
    const { container } = await show({
      segments: [{ ...pyme, gross_margin_pct: null }],
      deals: [won(10000, "2026-10-20T10:00:00Z")],
      cac_costs: [{ segment_id: "a", channel: "Eventos", amount: 6000, period: "2026-Q4" }],
    });
    await screen.findByText("Segmento · Pyme");
    expect(marksOf(tile("Payback estimado"))).toEqual(["Sin dato · falta margen"]);
    expect(container.textContent).not.toMatch(
      /margen bruto 100|Dentro del payback|Fuera del payback/,
    );
  });

  it("CA-14 / CA-13: each real row says its window; no «—» for a missing ACV, win rate, CAC or payback", async () => {
    const { container } = await show({ segments: [pyme] });
    await screen.findByText("Segmento · Pyme");
    for (const w of ["Todo el histórico", "Últimos 365 días", "Últimos 4 trimestres"])
      expect(screen.getAllByText(w).length, w).toBeGreaterThan(0);
    expect(container.textContent).not.toContain("Real (12 meses)");
    expect(screen.getAllByText("Win rate real · Últimos 365 días").length).toBeGreaterThan(0);
    expect(marksOf(container)).toEqual(
      expect.arrayContaining([
        "Sin dato · ningún deal cerrado en últimos 365 días",
        "Sin dato · sin costes en los últimos 4 trimestres",
      ]),
    );
    // team ratios not set and the real cycle (other metrics, NK-0106)
    expectNoBareDash(container, ["— Win rate objetivo", "— 60 días", "—", ": —"]);
    expectDataMarks(container);
  });
});

// F-012 (specs/benchmark-win-rate CA1–CA4): the cited reference, offered only on an empty cell without own closed deals.
describe("Win rate con referencia de mercado (F-012)", () => {
  const empty = { ...pyme, win_rate_target: null, field_sources: {} };
  const closed = (days: number) =>
    dealRow({
      segment_id: "a",
      amount: 10000,
      stage: "lost",
      closed_at: new Date(Date.UTC(2026, 10, 15, 12) - days * 86_400_000).toISOString(),
    });
  const line =
    /Referencia de mercado: 19\s% nuevo logo · 45\s% expansión \(Ebsta \+ Pavilion, 2025, p\.\s6\)/;
  /** The innermost elements whose whole text matches (the line is split in unbreakable groups). */
  const lines = (re: RegExp = line) =>
    [...document.querySelectorAll("p, td, span")].filter(
      (el) =>
        re.test(el.textContent ?? "") &&
        ![...el.children].some((c) => re.test(c.textContent ?? "")),
    ) as HTMLElement[];
  // The same cell lives in the phone card and in the desktop table.
  const triggers = () => screen.queryAllByRole("button", { name: "Ver referencia" });
  const winInputs = () => screen.getAllByDisplayValue("19") as HTMLInputElement[];

  afterEach(() => {
    cleanup();
    db.writes = undefined;
    db.failWrites = false;
    db.failReads = undefined;
    toastError.mockClear();
  });

  it("offers «Ver referencia» on an empty cell; the popover shows both figures, source and link, none chosen", async () => {
    await show({ segments: [empty] });
    await waitFor(() => expect(triggers().length).toBe(2));
    expect(screen.queryByText(/19 % ·/)).toBeNull();
    fireEvent.click(triggers()[0]!);
    const dialog = await screen.findByRole("dialog");
    const options = within(dialog).getAllByRole("button", { pressed: false });
    // no-break space: the figure never wraps away from its «%»
    expect(options.map((o) => o.textContent)).toEqual([
      "19\u00a0% · nuevo logo",
      "45\u00a0% · expansión",
    ]);
    expect(dialog.textContent).toContain(
      "Ebsta + Pavilion, GTM Benchmarks Report 2025, p.\u00a06 · datos 2024, tech/SaaS global · oportunidades ganadas sobre abiertas",
    );
    expect(within(dialog).getByRole("link", { name: /Ver estudio/ })).toHaveAttribute(
      "target",
      "_blank",
    );
  });

  it("choosing saves the figure with its source mark, shows its origin and removes the trigger", async () => {
    db.writes = [];
    await show({ segments: [empty] });
    await waitFor(() => expect(triggers().length).toBe(2));
    fireEvent.click(triggers()[0]!);
    fireEvent.click(await screen.findByRole("button", { name: /^19\s% · nuevo logo$/ }));
    await waitFor(() => expect(db.writes).toHaveLength(1));
    const [w] = db.writes!;
    expect(w).toMatchObject({ table: "segments", id: "a", patch: { win_rate_target: 19 } });
    expect(w!.patch.field_sources).toMatchObject({
      win_rate_target: { source: "ebsta_pavilion_2025", kind: "fuente", confirmedBy: "u1" },
    });
    await waitFor(() => expect(triggers()).toEqual([]));
    expect(lines(/^Referencia · Ebsta \+ Pavilion 2025 · elegida por ti$/).length).toBeGreaterThan(
      0,
    );
    expect(winInputs().length).toBeGreaterThan(0);
    // focus returns to the field, and leaving it unchanged writes nothing (the mark stays)
    await waitFor(() => expect(winInputs()).toContain(document.activeElement));
    fireEvent.blur(document.activeElement!);
    expect(db.writes).toHaveLength(1);
  });

  it("a failed save says why and keeps the cell empty, with the trigger still there", async () => {
    db.writes = [];
    await show({ segments: [empty] });
    await waitFor(() => expect(triggers().length).toBe(2));
    db.failWrites = true;
    fireEvent.click(triggers()[0]!);
    fireEvent.click(await screen.findByRole("button", { name: /^19\s% · nuevo logo$/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]![0]).toMatch(/conexión|conectar|red/i);
    expect(screen.queryByDisplayValue("19")).toBeNull();
    expect(triggers().length).toBe(2);
  });

  it("D6: a cell with a value has no trigger", async () => {
    await show({ segments: [pyme] });
    await screen.findByText("Segmento · Pyme");
    expect(triggers()).toEqual([]);
    expect(lines()).toEqual([]);
  });

  it("with no closed deal in 365 days (366) it is still offered", async () => {
    await show({ segments: [empty], deals: [closed(366)] });
    await waitFor(() => expect(triggers().length).toBe(2));
    expect(lines()).toEqual([]);
  });

  it("with 1 closed deal in the window: no trigger, only the reference line, outside any tint", async () => {
    await show({ segments: [empty], deals: [closed(1)] });
    await waitFor(() => expect(lines().length).toBe(2));
    expect(triggers()).toEqual([]);
    for (const el of lines()) {
      expect(el.closest(".bg-signal\\/5")).toBeNull();
      expect(el.textContent).not.toMatch(/encima|debajo/);
    }
  });

  it("from md the line is a note row under the segment, described by the field", async () => {
    await show({ segments: [empty], deals: [closed(1)] });
    await waitFor(() => expect(lines().length).toBe(2));
    const note = lines()
      .find((el) => el.closest("tr"))!
      .closest("tr")!;
    const data = note.previousElementSibling as HTMLElement;
    expect(data.querySelector("input")).toBeTruthy();
    expect(data.className).not.toContain("border-b");
    const field = [...data.querySelectorAll("input")].find((i) =>
      i.getAttribute("aria-describedby"),
    )!;
    const cell = document.getElementById(field.getAttribute("aria-describedby")!)!;
    expect(note.contains(cell)).toBe(true);
    // from «Win rate obj. %» to the last column
    const head = [...note.closest("table")!.querySelectorAll("thead th")];
    const from = head.findIndex((th) => th.textContent === "Win rate obj. %");
    expect(Number(cell.getAttribute("colspan"))).toBe(head.length - from);
  });

  it("R1: a list left by another screen under its own key is never taken as «no closed deals»", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(["deals-real"], []);
    db.failReads = ["deals"];
    await show({ segments: [empty] }, client);
    await screen.findAllByDisplayValue("Pyme");
    await new Promise((r) => setTimeout(r, 20));
    expect(triggers()).toEqual([]);
  });

  it("R3: a figure someone else saved meanwhile is not overwritten", async () => {
    db.writes = [];
    await show({ segments: [empty] });
    await waitFor(() => expect(triggers().length).toBe(2));
    fireEvent.click(triggers()[0]!);
    const option = await screen.findByRole("button", { name: /^19\s% · nuevo logo$/ });
    db.tables.segments = [{ ...empty, win_rate_target: 30 }];
    fireEvent.click(option);
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError.mock.calls[0]![0]).toContain("ya tiene un win rate");
    expect(db.writes).toEqual([]);
    await waitFor(() => expect(screen.getAllByDisplayValue("30").length).toBeGreaterThan(0));
    expect(screen.queryByDisplayValue("19")).toBeNull();
  });

  it("V6: the trigger is at least 44 px below md", async () => {
    await show({ segments: [empty] });
    await waitFor(() => expect(triggers().length).toBe(2));
    expect(triggers()[0]!.className).toMatch(/\bh-11\b/);
    expect(triggers()[0]!.className).toMatch(/\bmin-w-11\b/);
  });
});
