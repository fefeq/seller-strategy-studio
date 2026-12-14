// specs/tanda-feedback-fede CA4 (F-016) and CA5 (F-017): the CSV import says how far it got and warns before leaving;
// «Por envío» never takes more than the server accepts. Fictional data, fake database and importer, no network.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  sources: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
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
    for (const m of ["select", "order", "limit", "eq", "delete"]) q[m] = () => q;
    q.update = (v: Record<string, unknown>) => {
      h.updates.push(v);
      return q;
    };
    q.then = (r: (v: unknown) => unknown) =>
      Promise.resolve({ data: table === "lead_sources" ? h.sources : [], error: null }).then(r);
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#x">{children}</a>,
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
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: ["owner"] } }) }));
vi.mock("@/components/stage-settings", () => ({ useStages: () => ({ stages: [] }) }));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/import-review", () => ({ ImportReview: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { LEAD_LIMITS } from "@/lib/leads";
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
