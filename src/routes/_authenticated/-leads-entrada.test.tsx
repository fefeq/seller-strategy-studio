// specs/tanda-feedback-fede CA4 (F-016) and CA5 (F-017): the CSV import says how far it got and warns before leaving;
// «Por envío» never takes more than the server accepts. Fictional data, fake database and importer, no network.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  /** The next writes to Supabase answer with this error. */
  writeError: null as { message: string } | null,
  /** The next writes touch no row (RLS, another company, deleted row): no error and nothing back. */
  noRows: false,
  sources: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  /** Open leads without a qualification, as the count after an import answers. */
  unqualified: 0 as number | null,
  calls: [] as number[],
  /** Each import call waits here: resolve it, or reject it to cut the upload. */
  pending: [] as { ok: () => void; fail: () => void }[],
  /** What the screen last asked the router to block. */
  blocker: null as null | {
    disabled?: boolean;
    enableBeforeUnload?: unknown;
    shouldBlockFn: (a: {
      current: { pathname: string };
      next: { pathname: string };
    }) => Promise<boolean>;
  },
  confirm: vi.fn(async () => false),
  existing: 0,
  dealsOnly: 0,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "order", "limit", "delete", "not", "in", "is"]) q[m] = () => q;
    let patch: Record<string, unknown> | null = null;
    q.update = (v: Record<string, unknown>) => {
      h.updates.push(v);
      patch = v;
      return q;
    };
    let written: unknown[] = [];
    q.eq = (column: string, value: unknown) => {
      // A successful write changes the fake row, so what the screen reads next is what it wrote.
      if (patch && column === "id" && !h.writeError && !h.noRows) {
        h.sources = h.sources.map((s) => (s.id === value ? { ...s, ...patch } : s));
        written = h.sources.filter((s) => s.id === value);
      }
      return q;
    };
    q.then = (r: (v: unknown) => unknown) =>
      Promise.resolve({
        data: patch ? written : table === "lead_sources" ? h.sources : [],
        error: patch ? h.writeError : null,
        count: table === "leads" ? h.unqualified : null,
      }).then(r);
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  // The class comes through: a link drawn as a button (asChild) keeps its look.
  Link: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <a href="#x" className={className}>
      {children}
    </a>
  ),
  useBlocker: (o: NonNullable<typeof h.blocker>) => {
    h.blocker = o;
  },
}));
vi.mock("@/components/confirm-dialog", () => ({ askConfirm: h.confirm }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/leads.functions", () => ({
  importLeads: ({ data }: { data: { rows: unknown[] } }) => {
    h.calls.push(data.rows.length);
    return new Promise((done, reject) =>
      h.pending.push({
        // Some rows are leads that were already there: they are sent, not created.
        ok: () =>
          done({
            // A sales-stage row on a lead that was already there counts as «created» (its deal), not as a lead.
            created: data.rows.length - h.existing + h.dealsOnly,
            leadsCreated: data.rows.length - h.existing,
            updated: h.existing - h.dealsOnly,
            errors: [],
          }),
        fail: () => reject(new Error("Failed to fetch")),
      }),
    );
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@/components/stage-settings", () => ({ useStages: () => ({ stages: [] }) }));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/import-review", () => ({ ImportReview: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { LEAD_LIMITS } from "@/lib/leads";
import { MAX } from "@/lib/lead-qualify";
import { MAX_DAILY_LIMIT, NOT_UPDATED } from "@/lib/intake-pause";
import { Route } from "./leads.entrada";

const Screen = Route.options.component!;
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Screen />
    </QueryClientProvider>,
  );
const TOTAL = LEAD_LIMITS.maxLeads + 50;

beforeEach(() => {
  h.sources = [];
  h.roles = ["owner"];
  h.writeError = null;
  h.noRows = false;
  h.unqualified = 0;
  h.updates.length = 0;
  h.calls.length = 0;
  h.pending.length = 0;
  h.blocker = null;
  h.existing = 0;
  h.dealsOnly = 0;
  h.confirm.mockClear();
  vi.mocked(toast.error).mockClear();
  vi.mocked(toast.success).mockClear();
});

/** jsdom's File has no arrayBuffer: give it one. */
function csvFile(text: string) {
  const file = new File([text], "leads.csv", { type: "text/csv" });
  file.arrayBuffer = async () => new TextEncoder().encode(text).buffer as ArrayBuffer;
  return file;
}
/** Loads a CSV of TOTAL invented companies and presses the import button. */
async function startImport(container: HTMLElement) {
  const csv = ["empresa", ...Array.from({ length: TOTAL }, (_, i) => `Ficticia ${i}`)].join("\n");
  const file = csvFile(csv);
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
  fireEvent.click(await screen.findByRole("button", { name: `Importar ${TOTAL} leads` }));
  await waitFor(() => expect(h.pending).toHaveLength(1));
}
/** True when leaving the page now would make the browser ask. */
function warnsOnLeave() {
  const e = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
}

describe("CSV import progress (F-016)", () => {
  it("says there is no row limit and the size of each batch", async () => {
    const { container } = show();
    const csv = csvFile("empresa\nFicticia");
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [csv] } });
    expect(
      await screen.findByText(`Sin tope de filas; se envía de a ${LEAD_LIMITS.maxLeads}.`),
    ).toBeTruthy();
    expect(warnsOnLeave()).toBe(false);
  });

  it("shows «X de N filas», warns before leaving and stops warning when done", async () => {
    const { container } = show();
    await startImport(container);
    expect(screen.getByRole("progressbar")).toBeTruthy();
    expect(screen.getByText(`0 de ${TOTAL} filas`)).toBeTruthy();
    expect(screen.getByText(/No cierres esta pestaña/)).toBeTruthy();
    expect(warnsOnLeave()).toBe(true);
    await act(async () => h.pending[0]!.ok());
    expect(screen.getByText(`${LEAD_LIMITS.maxLeads} de ${TOTAL} filas`)).toBeTruthy();
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.ok());
    await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
    expect(warnsOnLeave()).toBe(false);
  });

  it("asks before leaving inside the app while it runs (tanda-detalles CA3)", async () => {
    const { container } = show();
    const go = (next: string) =>
      h.blocker!.shouldBlockFn({
        current: { pathname: "/leads/entrada" },
        next: { pathname: next },
      });
    expect(h.blocker!.disabled).toBe(true);
    await startImport(container);
    expect(h.blocker!.disabled).toBe(false);
    // «Seguir aquí» blocks; «Salir» lets the person go.
    expect(await go("/home")).toBe(true);
    h.confirm.mockResolvedValueOnce(true);
    expect(await go("/home")).toBe(false);
    expect(h.confirm).toHaveBeenCalledTimes(2);
    // Staying on the same screen (an anchor) asks nothing.
    expect(await go("/leads/entrada")).toBe(false);
    expect(h.confirm).toHaveBeenCalledTimes(2);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.ok());
    await waitFor(() => expect(h.blocker!.disabled).toBe(true));
  });

  it("keeps warning about closing the tab after leaving the screen, until it ends", async () => {
    const { container, unmount } = show();
    await startImport(container);
    unmount();
    expect(warnsOnLeave()).toBe(true);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.ok());
    await waitFor(() => expect(warnsOnLeave()).toBe(false));
  });

  it("«Entraron N» counts the leads created, not the rows sent (tanda-detalles CA4)", async () => {
    h.existing = 30;
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.fail());
    expect((await screen.findByRole("alert")).textContent).toContain(
      `Entraron al menos ${LEAD_LIMITS.maxLeads - 30} de ${TOTAL}. Otros 30 ya estaban y se actualizaron.`,
    );
  });

  it("deals created for leads that were already there count as updated (tanda-detalles CA4)", async () => {
    h.existing = 50;
    h.dealsOnly = 50;
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.ok());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    // Both batches: 250 rows, 100 of them on leads that were already there.
    expect(toast.success).toHaveBeenCalledWith(`${TOTAL - 100} leads nuevos · 100 actualizados`);
  });

  it("with nothing confirmed it does not say «al menos 0»", async () => {
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.fail());
    const text = (await screen.findByRole("alert")).textContent;
    expect(text).toContain(`No se confirmó ningún lead nuevo de ${TOTAL}.`);
    expect(text).not.toContain("al menos");
  });

  it("when a batch fails it says how many got in and that uploading again does not duplicate", async () => {
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.fail());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      `Entraron al menos ${LEAD_LIMITS.maxLeads} de ${TOTAL}. Vuelve a subir el mismo archivo: no duplica.`,
    );
    expect(alert.textContent).toContain("No hay conexión");
    expect(warnsOnLeave()).toBe(false);
  });
});

describe("«Por envío» (F-017)", () => {
  const source = (kind: string, max_per_request: number) => ({
    id: "s1",
    name: "Conexión ficticia",
    kind,
    mode: "review",
    active: true,
    default_stage: "new",
    token_hint: "abcd",
    received_count: 0,
    daily_limit: 500,
    max_per_request,
  });
  const field = () => screen.findByRole<HTMLInputElement>("spinbutton", { name: "Por envío" });
  const type = async (v: string) => {
    const input = await field();
    fireEvent.change(input, { target: { value: v } });
    fireEvent.blur(input);
    return input;
  };

  it("shows a stored value over the server cap as the real cap, and says the cap", async () => {
    h.sources = [source("leads", 500)];
    show();
    expect((await field()).value).toBe(String(LEAD_LIMITS.maxLeads));
    expect(screen.getByText(`Máximo ${LEAD_LIMITS.maxLeads} por envío`)).toBeTruthy();
    expect(h.updates).toEqual([]);
  });

  it("does not take more than the cap: saves the cap and says why", async () => {
    h.sources = [source("leads", 100)];
    show();
    const input = await type("400");
    expect(input.value).toBe(String(LEAD_LIMITS.maxLeads));
    expect(h.updates).toEqual([{ max_per_request: LEAD_LIMITS.maxLeads }]);
    expect(vi.mocked(toast.error).mock.calls[0]![0]).toContain(String(LEAD_LIMITS.maxLeads));
  });

  it("an account connection keeps the accounts link's own limit (500)", async () => {
    h.sources = [source("accounts", 100)];
    show();
    await type("400");
    expect(h.updates).toEqual([{ max_per_request: 400 }]);
  });
});

/** The usage line of a row, whatever spans it is made of. */
const usage = (text: string) => (_: string, el: Element | null) =>
  el?.tagName === "SPAN" && el.textContent === text;

// specs/avisos-cupo CA1 (E9, escenarios T1/T7): each connection says how much of today's quota it used.
describe("«Hoy: N de M filas» (CA1)", () => {
  const source = (o: Record<string, unknown> = {}) => ({
    id: "s1",
    name: "Webhook Demo A",
    kind: "leads",
    mode: "review",
    active: true,
    paused_reason: null,
    default_stage: "new",
    token_hint: "abcd",
    received_count: 0,
    daily_limit: 200,
    max_per_request: 50,
    day_count: 120,
    day_date: new Date().toISOString().slice(0, 10),
    ...o,
  });

  it("shows today's use, the daily limit and the rows per send", async () => {
    h.sources = [source()];
    show();
    const line = await screen.findByText(usage("Hoy: 120 de 200 filas · máximo 50 por envío"));
    for (const part of ["Hoy: 120 de 200 filas", "máximo 50 por envío"])
      expect(within(line).getByText(part).className).toContain("whitespace-nowrap");
    expect(screen.getByText("Activa")).toBeTruthy();
  });

  it("a count from another day is 0", async () => {
    h.sources = [source({ day_date: "2026-01-01" })];
    show();
    expect(
      await screen.findByText(usage("Hoy: 0 de 200 filas · máximo 50 por envío")),
    ).toBeTruthy();
  });

  it("«Pausar» pauses without asking and leaves no reason", async () => {
    h.sources = [source()];
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Pausar" }));
    await waitFor(() => expect(h.updates).toEqual([{ active: false, paused_reason: null }]));
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("paused by hand: «En pausa» and «Reactivar» in the row", async () => {
    h.sources = [source({ active: false })];
    show();
    expect(await screen.findByText("En pausa")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reactivar" }));
    await waitFor(() => expect(h.updates).toEqual([{ active: true, paused_reason: null }]));
  });
});

// specs/avisos-cupo CA2 (E3–E8; escenarios T1, T2, T4, T6, T8): the notice of a connection paused by the daily limit.
describe("paused by the daily limit (CA2)", () => {
  const source = (o: Record<string, unknown> = {}) => ({
    id: "s1",
    name: "Webhook Demo A",
    kind: "leads",
    mode: "review",
    active: false,
    paused_reason: "Se superó el límite diario de 200 filas.",
    default_stage: "new",
    token_hint: "abcd",
    received_count: 0,
    daily_limit: 200,
    max_per_request: 50,
    day_count: 200,
    day_date: new Date().toISOString().slice(0, 10),
    ...o,
  });
  const notice = () => screen.findByRole("status");
  const noticeText = async () => (await notice()).textContent ?? "";
  const inNotice = async () => within(await notice());
  const FORBIDDEN = /en cola|hasta mañana|se reanuda/i;

  const limitField = async () =>
    (await inNotice()).getByRole<HTMLInputElement>("textbox", { name: "Límite diario" });
  const raiseButton = async () =>
    (await inNotice()).getByRole<HTMLButtonElement>("button", { name: "Subir límite y reactivar" });
  const times = (text: string, what: string) => text.split(what).length - 1;

  it("with today's quota used up: the field comes with the minimum and the primary is alive (T1, D8)", async () => {
    h.sources = [source()];
    show();
    const text = await noticeText();
    expect(text).toContain("En pausa");
    expect(text).toContain("Webhook Demo A");
    expect(text).toContain("Llegó a su límite de 200 filas por día.");
    expect(text).toContain("Los envíos se rechazan hasta que la reactives.");
    expect(text).toContain(
      "Si la reactivas sin subir el límite, cualquier envío la vuelve a pausar.",
    );
    expect(text).not.toContain("el próximo envío");
    // V3: today's figure is said once.
    expect(times(text, "200 de 200")).toBe(1);
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
    const limit = await limitField();
    expect(limit.value).toBe("250");
    expect([limit.type, limit.inputMode, limit.pattern]).toEqual(["text", "numeric", "[0-9]*"]);
    const raise = await raiseButton();
    expect(raise.disabled).toBe(false);
    // V1: a disabled primary keeps an edge over the notice's paper in the dark theme.
    expect(raise.className).toContain("dark:disabled:border-hairline-firm");
    expect((await inNotice()).getByRole("button", { name: "Reactivar igual" })).toBeTruthy();
    fireEvent.click(raise);
    await waitFor(() =>
      expect(h.updates).toEqual([{ active: true, paused_reason: null, daily_limit: 250 }]),
    );
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });

  it.each(["249", "201", "", "2e3", "260.5"])(
    "«%s» does not fit a full send: says why and the primary is off (R1)",
    async (value) => {
      h.sources = [source()];
      show();
      fireEvent.change(await limitField(), { target: { value } });
      expect((await raiseButton()).disabled).toBe(true);
      expect(await noticeText()).toContain("Pon al menos 250 para que entre un envío completo.");
      expect((await limitField()).getAttribute("aria-invalid")).toBe("true");
    },
  );

  it("above the largest daily limit: says the maximum", async () => {
    h.sources = [source()];
    show();
    fireEvent.change(await limitField(), { target: { value: String(MAX_DAILY_LIMIT + 1) } });
    expect((await raiseButton()).disabled).toBe(true);
    expect(await noticeText()).toContain(`El máximo es ${MAX_DAILY_LIMIT} filas por día.`);
  });

  it("without a pause «Nueva conexión» is the primary", async () => {
    h.sources = [source({ active: true, paused_reason: null })];
    show();
    await screen.findByText("Activa");
    expect(screen.getByRole("button", { name: "+ Nueva conexión" }).className).toContain(
      "bg-accent-brand ",
    );
  });

  it("«Nueva conexión» steps down to outline while the notice holds the primary", async () => {
    h.sources = [source()];
    show();
    await notice();
    expect(screen.getByRole("button", { name: "+ Nueva conexión" }).className).not.toContain(
      "bg-accent-brand ",
    );
  });

  it("the row's «Reactivar» takes the focus to the limit instead of writing (T1)", async () => {
    h.sources = [source()];
    show();
    await notice();
    const row = screen
      .getAllByRole("button", { name: "Reactivar" })
      .find((b) => !screen.getByRole("status").contains(b))!;
    fireEvent.click(row);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Límite diario" })),
    );
    expect(h.updates).toEqual([]);
  });

  it("close to the limit: says how big a send still fits (R2, T6)", async () => {
    h.sources = [source({ day_count: 170 })];
    show();
    const text = await noticeText();
    expect(text).toContain("Se pausó por su límite diario, que hoy es de 200 filas.");
    expect(text).toContain("Hoy ya entraron 170 de 200.");
    expect(text).toContain("un envío de más de 30 filas la vuelve a pausar");
    expect(times(text, "170 de 200")).toBe(1);
    expect((await limitField()).value).toBe("220");
    fireEvent.click((await inNotice()).getByRole("button", { name: "Reactivar igual" }));
    await waitFor(() => expect(h.updates).toEqual([{ active: true, paused_reason: null }]));
  });

  it("paused yesterday: today is 0 and nothing says it is at the limit now (R4)", async () => {
    h.sources = [source({ day_date: "2026-01-01" })];
    show();
    const text = await noticeText();
    expect(text).toContain("Se pausó por su límite diario, que hoy es de 200 filas.");
    expect(text).toContain("Hoy: 0 de 200.");
    expect(text).not.toContain("Llegó a su límite");
    expect((await inNotice()).getByRole("button", { name: "Reactivar" })).toBeTruthy();
  });

  it("raising the limit in the row while paused: the notice follows without contradiction (R5)", async () => {
    h.sources = [source()];
    show();
    await notice();
    const daily = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Límite diario" });
    expect(daily.max).toBe(String(MAX_DAILY_LIMIT));
    fireEvent.change(daily, { target: { value: "400" } });
    fireEvent.blur(daily);
    await waitFor(async () =>
      expect(await noticeText()).toContain(
        "Se pausó por su límite diario, que hoy es de 400 filas.",
      ),
    );
    expect(await noticeText()).toContain("Hoy: 200 de 400.");
    expect(await noticeText()).not.toContain("Llegó a su límite");
    expect((await inNotice()).queryByRole("textbox")).toBeNull();
  });

  it.each(["Reactivar", "Pausar"])("«%s» that touches no row says so (R3)", async (action) => {
    h.sources = [
      source(action === "Pausar" ? { active: true, paused_reason: null } : { day_count: 20 }),
    ];
    h.noRows = true;
    show();
    const button = (await screen.findAllByRole("button", { name: action }))[0]!;
    fireEvent.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(NOT_UPDATED));
  });

  it("the row's «Reactivar» that touches no row says so too (R3)", async () => {
    h.sources = [source({ paused_reason: null })];
    h.noRows = true;
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Reactivar" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(NOT_UPDATED));
  });

  it("the notice sits under the heading, before the description (V2)", async () => {
    h.sources = [source()];
    show();
    const description = screen.getByText(/Cada lead entra en/);
    expect(
      (await notice()).compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(description.closest("p")!.className).not.toContain("-mt-4");
  });

  it.each([20, 150])("with room for a full send (%i used): only «Reactivar» (T6)", async (used) => {
    h.sources = [source({ day_count: used })];
    show();
    const n = await inNotice();
    expect(n.getByRole("button", { name: "Reactivar" })).toBeTruthy();
    expect(n.queryByRole("textbox")).toBeNull();
    expect(await noticeText()).not.toContain("vuelve a pausar");
    expect(await noticeText()).toContain(`Hoy: ${used} de 200.`);
  });

  it("reactivated: notice gone, the row says «Activa» and nothing is written twice (T4)", async () => {
    h.sources = [source({ day_count: 20 })];
    show();
    const button = (await inNotice()).getByRole("button", { name: "Reactivar" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(screen.getByText("Activa")).toBeTruthy();
    expect(h.updates).toEqual([{ active: true, paused_reason: null }]);
  });

  it("a failed write says why and leaves the notice as it was (E8)", async () => {
    h.sources = [source({ day_count: 20 })];
    h.writeError = { message: "Failed to fetch" };
    show();
    fireEvent.click((await inNotice()).getByRole("button", { name: "Reactivar" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls[0]![0]).toContain("No hay conexión");
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText("En pausa", { selector: "span.text-xs *, span.text-xs" })).toBeTruthy();
  });

  it.each([["sdr"], ["ae"]])("%s reads the notice without actions (T2)", async (role) => {
    h.roles = [role];
    h.sources = [source()];
    show();
    const text = await noticeText();
    expect(text).toContain("Hoy: 200 de 200");
    expect(text).toContain("Pídele a un Owner, Sales Leader o Marketing que la reactive.");
    expect(text).not.toContain("reactives");
    expect((await inNotice()).queryByRole("button")).toBeNull();
    expect((await inNotice()).queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reactivar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pausar" })).toBeNull();
  });

  it("marketing has the actions (T2)", async () => {
    h.roles = ["marketing"];
    h.sources = [source()];
    show();
    expect(
      (await inNotice()).getByRole("button", { name: "Subir límite y reactivar" }),
    ).toBeTruthy();
  });

  it("paused by hand gives no notice (T5)", async () => {
    h.sources = [source({ paused_reason: null })];
    show();
    await screen.findByText("En pausa");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("several paused: one notice, three rows and «y 1 más» (T8)", async () => {
    h.sources = [
      ...["A", "B", "C", "D"].map((x) =>
        source({ id: x, name: `Conexión ${x}`, day_count: x === "A" ? 20 : 200 }),
      ),
      source({ id: "m", name: "Manual", paused_reason: null }),
    ];
    show();
    const text = await noticeText();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(text).toContain("En pausa · 4 conexiones");
    for (const x of ["A", "B", "C"]) expect(text).toContain(`Conexión ${x}`);
    expect(text).toContain("Se pausaron por su límite diario.");
    // V3: in each row the figure is said once and the warning does not repeat it.
    expect(text).not.toContain("Hoy ya entraron");
    expect(times(text, "200 de 200")).toBe(2);
    expect(text).not.toContain("Conexión D");
    expect(text).not.toContain("Manual");
    expect((await inNotice()).getByText("y 1 más")).toBeTruthy();
    // One primary action in the view: the other rows' buttons step down.
    const primaries = (await inNotice())
      .getAllByRole("button")
      .filter((b) => b.className.includes("bg-accent-brand "));
    expect(primaries).toHaveLength(1);
  });
});

// specs/avisos-cupo CA4 (E11, D6, D7; escenario T10): what the screen says when an import ends well.
describe("CSV import finished (CA4)", () => {
  const finish = async () => {
    const view = show();
    await startImport(view.container);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.ok());
    return view;
  };

  it("says how many got in and how many the company has unqualified (R7)", async () => {
    h.unqualified = MAX + 1;
    await finish();
    expect(
      await screen.findByText(
        `Entraron ${TOTAL} leads. Hay ${MAX + 1} leads sin calificar en tu empresa. La IA califica hasta ${MAX} por vez: toca «Calificar con IA» en Leads.`,
      ),
    ).toBeTruthy();
    // V5: the link starts where the text does.
    const link = screen.getByText("Ir a Leads");
    for (const c of ["px-0", "h-auto", "md:h-auto"]) expect(link.className).toContain(c);
  });

  it.each([MAX, 0, null])("with %s unqualified it only says how many got in", async (n) => {
    h.unqualified = n;
    await finish();
    expect(await screen.findByText(`Entraron ${TOTAL} leads.`)).toBeTruthy();
    expect(screen.queryByText(/sin calificar/)).toBeNull();
  });

  it("a cut import says nothing of this", async () => {
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.fail());
    await screen.findByRole("alert");
    expect(screen.queryByText(/^Entraron \d+ leads/)).toBeNull();
  });
});

// specs/avisos-cupo, Varo's re-review (V11, V13, V14).
describe("figures and row fields", () => {
  const source = (o: Record<string, unknown> = {}) => ({
    id: "s1",
    name: "Webhook Demo A",
    kind: "leads",
    mode: "review",
    active: false,
    paused_reason: "Límite diario",
    default_stage: "new",
    token_hint: "abcd",
    received_count: 0,
    daily_limit: 200,
    max_per_request: 50,
    day_count: 200,
    day_date: new Date().toISOString().slice(0, 10),
    ...o,
  });
  /** The nearest element that keeps this text on one line, or null. */
  const unbroken = (root: HTMLElement, text: string) =>
    [...root.querySelectorAll(".whitespace-nowrap")].find((e) => e.textContent?.includes(text)) ??
    null;

  it.each([
    ["ae", [source()], ["Hoy: 200 de 200"]],
    ["owner", [source()], ["200 de 200"]],
    ["ae", [source(), source({ id: "s2", day_count: 40 })], ["Hoy: 200 de 200", "Hoy: 40 de 200"]],
  ])("%s: «N de M» never breaks (V11)", async (role, sources, texts) => {
    h.roles = [role as string];
    h.sources = sources as Record<string, unknown>[];
    show();
    const notice = await screen.findByRole("status");
    for (const t of texts as string[]) expect(unbroken(notice, t), t).not.toBeNull();
  });

  it("the row and the notice call the field the same (V13)", async () => {
    h.sources = [source({ paused_reason: null })];
    show();
    expect(await screen.findByRole("spinbutton", { name: "Límite diario" })).toBeTruthy();
    expect(screen.queryByText("Al día")).toBeNull();
  });

  it("the row's fields align by the top, the help hanging under them (V14)", async () => {
    h.sources = [source({ paused_reason: null })];
    show();
    const field = await screen.findByRole("spinbutton", { name: "Por envío" });
    const row = field.closest("div.flex-wrap")!;
    expect(row.className).toContain("items-start");
    expect(row.className).not.toContain("items-end");
    expect(screen.getByRole("button", { name: "Reactivar" }).className).toContain("self-end");
  });
});

// specs/ui-amigable D19: the section headings of Entrada de leads do not compete with the h1 (DESIGN X1: h2 = `head`).
describe("section headings", () => {
  it("the three h2 use `head`, not a title size", async () => {
    show();
    for (const name of ["Conexiones de entrada", "Subir CSV", "Últimos leads"]) {
      const h2 = await screen.findByRole("heading", { level: 2, name });
      expect(h2.className, name).toContain("head");
      expect(h2.className, name).not.toContain("text-3xl");
    }
  });
});
