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
