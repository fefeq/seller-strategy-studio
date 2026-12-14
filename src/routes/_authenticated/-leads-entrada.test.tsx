// specs/tanda-feedback-fede CA4 (F-016) and CA5 (F-017): the CSV import says how far it got and warns before leaving;
// «Por envío» never takes more than the server accepts. Fictional data, fake database and importer, no network.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  /** The next writes to Supabase answer with this error. */
  writeError: null as { message: string } | null,
  sources: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  /** Open leads without a qualification, as the count after an import answers. */
  unqualified: 0 as number | null,
  calls: [] as number[],
  /** Each import call waits here: resolve it, or reject it to cut the upload. */
  pending: [] as { ok: () => void; fail: () => void }[],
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
    q.eq = (column: string, value: unknown) => {
      // A successful write changes the fake row, so what the screen reads next is what it wrote.
      if (patch && column === "id" && !h.writeError)
        h.sources = h.sources.map((s) => (s.id === value ? { ...s, ...patch } : s));
      return q;
    };
    q.then = (r: (v: unknown) => unknown) =>
      Promise.resolve({
        data: table === "lead_sources" ? h.sources : [],
        error: patch ? h.writeError : null,
        count: table === "leads" ? h.unqualified : null,
      }).then(r);
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/leads.functions", () => ({
  importLeads: ({ data }: { data: { rows: unknown[] } }) => {
    h.calls.push(data.rows.length);
    return new Promise((done, reject) =>
      h.pending.push({
        ok: () => done({ created: data.rows.length, updated: 0, errors: [] }),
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
  h.unqualified = 0;
  h.updates.length = 0;
  h.calls.length = 0;
  h.pending.length = 0;
  vi.mocked(toast.error).mockClear();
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

  it("when a batch fails it says how many got in and that uploading again does not duplicate", async () => {
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.ok());
    await waitFor(() => expect(h.pending).toHaveLength(2));
    await act(async () => h.pending[1]!.fail());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      `Entraron ${LEAD_LIMITS.maxLeads} de ${TOTAL}. Vuelve a subir el mismo archivo: no duplica.`,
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
    expect(await screen.findByText("Hoy: 120 de 200 filas · máximo 50 por envío")).toBeTruthy();
    expect(screen.getByText("Activa")).toBeTruthy();
  });

  it("a count from another day is 0", async () => {
    h.sources = [source({ day_date: "2026-01-01" })];
    show();
    expect(await screen.findByText("Hoy: 0 de 200 filas · máximo 50 por envío")).toBeTruthy();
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

  it("with today's quota used up: warns, offers to raise the limit (T1)", async () => {
    h.sources = [source()];
    show();
    const text = await noticeText();
    expect(text).toContain("En pausa");
    expect(text).toContain("Webhook Demo A");
    expect(text).toContain("Hoy: 200 de 200");
    expect(text).toContain("Los envíos se rechazan hasta que la reactives");
    expect(text).toContain("el próximo envío la vuelve a pausar");
    expect(text).toContain("al menos 250");
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
    const n = await inNotice();
    const limit = n.getByRole<HTMLInputElement>("spinbutton", { name: "Límite diario" });
    expect(limit.value).toBe("200");
    const raise = n.getByRole<HTMLButtonElement>("button", { name: "Subir límite y reactivar" });
    expect(raise.disabled).toBe(true);
    expect(n.getByRole("button", { name: "Reactivar igual" })).toBeTruthy();
    fireEvent.change(limit, { target: { value: "300" } });
    expect(raise.disabled).toBe(false);
    fireEvent.click(raise);
    await waitFor(() =>
      expect(h.updates).toEqual([{ active: true, paused_reason: null, daily_limit: 300 }]),
    );
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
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
      expect(document.activeElement).toBe(
        screen.getByRole("spinbutton", { name: "Límite diario" }),
      ),
    );
    expect(h.updates).toEqual([]);
  });

  it("«Reactivar igual» keeps the limit (T6)", async () => {
    h.sources = [source({ day_count: 170 })];
    show();
    expect(await noticeText()).toContain("Hoy ya entraron 170 de 200");
    expect(await noticeText()).toContain("al menos 220");
    fireEvent.click((await inNotice()).getByRole("button", { name: "Reactivar igual" }));
    await waitFor(() => expect(h.updates).toEqual([{ active: true, paused_reason: null }]));
  });

  it.each([20, 150])("with room for a full send (%i used): only «Reactivar» (T6)", async (used) => {
    h.sources = [source({ day_count: used })];
    show();
    const n = await inNotice();
    expect(n.getByRole("button", { name: "Reactivar" })).toBeTruthy();
    expect(n.queryByRole("spinbutton")).toBeNull();
    expect(await noticeText()).not.toContain("vuelve a pausar");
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
    expect((await inNotice()).queryByRole("spinbutton")).toBeNull();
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

  it("says how many got in and, with more than MAX unqualified, that they go MAX at a time", async () => {
    h.unqualified = MAX + 1;
    await finish();
    expect(
      await screen.findByText(
        `Entraron ${TOTAL} leads. La IA los califica de a ${MAX}: toca «Calificar con IA» en Leads.`,
      ),
    ).toBeTruthy();
    expect(screen.getByText("Ir a Leads")).toBeTruthy();
  });

  it.each([MAX, 0, null])("with %s unqualified it only says how many got in", async (n) => {
    h.unqualified = n;
    await finish();
    expect(await screen.findByText(`Entraron ${TOTAL} leads.`)).toBeTruthy();
    expect(screen.queryByText(/La IA los califica/)).toBeNull();
  });

  it("a cut import says nothing of this", async () => {
    const { container } = show();
    await startImport(container);
    await act(async () => h.pending[0]!.fail());
    await screen.findByRole("alert");
    expect(screen.queryByText(/^Entraron \d+ leads/)).toBeNull();
  });
});
