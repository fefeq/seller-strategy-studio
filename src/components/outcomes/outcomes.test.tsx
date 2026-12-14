// specs/sugerencia-resultado (F-024): «¿Cómo salió?» (Para mí), the Resultado column (Equipo), the Métricas panel and
// the one-time local migration. The data layer (suggestion-outcomes-data.ts) is mocked here and tested on its own.
// Fictional ids and names only.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

const h = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  tables: {} as Record<string, unknown[]>,
  record: vi.fn(),
  current: vi.fn(),
  errText: vi.fn(),
  loadCheck: vi.fn(),
  loadOutcomes: vi.fn(),
  counts: vi.fn(),
  migrate: vi.fn(),
}));

vi.mock("@/lib/suggestion-outcomes-data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/suggestion-outcomes-data")>()),
  recordOutcome: h.record,
  currentOutcomeRow: h.current,
  outcomeErrorText: h.errText,
  loadCheckList: h.loadCheck,
  loadOutcomes: h.loadOutcomes,
  loadOutcomeCounts: h.counts,
  migrateLocalOutcomes: h.migrate,
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (data: unknown): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) => Promise.resolve({ data, error: null }).then(f)
            : () => chain(data),
      },
    );
  return { supabase: { from: (t: string) => chain(h.tables[t] ?? []) } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "me" }, roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/agent.functions", () => ({
  decideSuggestion: vi.fn(),
  refreshSuggestions: vi.fn(),
}));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: vi.fn() }) }));
vi.mock("sonner", () => ({
  toast: Object.assign(
    vi.fn(() => "t"),
    { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
  ),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

import { HowDidItGo } from "@/components/outcomes/how-did-it-go";
import { OutcomeCountsPanel } from "@/components/outcomes/outcome-counts-panel";
import { useLocalOutcomeMigration } from "@/components/outcomes/use-local-outcome-migration";
import { SuggestionBoard } from "@/components/suggestion-board";

const DAY = 86_400_000;
const ago = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const sug = (n: number, extra: Record<string, unknown> = {}) => ({
  id: uuid(n),
  title: `Llamar a la cuenta ${n}`,
  status: "approved",
  user_id: "me",
  link: null,
  strategy: null,
  detector: "meddpicc_gaps",
  dedupe_key: `m:${n}`,
  created_at: ago(20),
  updated_at: ago(n),
  ...extra,
});
const outcome = (n: number, o: string | null, by = "me", extra: Record<string, unknown> = {}) => ({
  suggestion_id: uuid(n),
  outcome: o,
  draft_edited: false,
  recorded_by: by,
  recorded_at: ago(2),
  ...extra,
});

/** What record_suggestion_outcome returns: the row with its author and time (review C4). */
const saved = (sid: string, o: string | null, by = "me", at = "2026-12-14T10:00:00Z") => ({
  suggestion_id: sid,
  outcome: o,
  draft_edited: false,
  recorded_by: by,
  recorded_at: at,
});

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  );

const toastCall = (text: string) => vi.mocked(toast).mock.calls.find((c) => c[0] === text);

beforeEach(() => {
  h.roles = ["owner"];
  h.tables = {};
  for (const f of [
    h.record,
    h.current,
    h.errText,
    h.loadCheck,
    h.loadOutcomes,
    h.counts,
    h.migrate,
  ])
    f.mockReset();
  h.record.mockImplementation(async (_db: unknown, sid: string, o: string | null) => saved(sid, o));
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
  localStorage.clear();
});
afterEach(cleanup);

// ─── «¿Cómo salió?» ──────────────────────────────────────────────────────────────────────────────
describe("«¿Cómo salió?» (D9, E1–E7)", () => {
  const block = () => screen.getByRole("region", { name: /¿Cómo salió\?/ });
  const group = (n: number) =>
    within(block()).getByRole("radiogroup", { name: `Resultado de: Llamar a la cuenta ${n}` });

  it("unmarked first with a badge; who marked it shows before touching (E7); chips are radios", async () => {
    h.loadCheck.mockResolvedValue({
      suggestions: [sug(1), sug(2, { user_id: null }), sug(3)],
      outcomes: [outcome(1, "replied", "ana", { draft_edited: true })],
      names: { ana: "Ana" },
    });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    expect(within(block()).getByText("2 sin marcar")).toBeInTheDocument();
    expect(
      within(block()).getByText("Lo que aprobaste en los últimos 30 días"),
    ).toBeInTheDocument();
    const titles = within(block())
      .getAllByRole("listitem")
      .map((li) => li.querySelector("p")!.textContent);
    expect(titles).toEqual([
      "Llamar a la cuenta 2",
      "Llamar a la cuenta 3",
      "Llamar a la cuenta 1",
    ]);
    expect(
      within(block()).getByText("Hecha hace 1 d · Con borrador editado · Marcó Ana · hace 2 d"),
    ).toBeInTheDocument();
    const radios = within(group(1)).getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual([
      "Respondió",
      "Objeción",
      "Reunión agendada",
      "Sin respuesta",
    ]);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    expect(radios[1]).toHaveAttribute("aria-checked", "false");
  });

  it("one click saves through the function, lights at once and offers «Deshacer» (E4, P5)", async () => {
    h.loadCheck.mockResolvedValue({ suggestions: [sug(1)], outcomes: [], names: {} });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    const chip = within(group(1)).getByRole("radio", { name: "Reunión agendada" });
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-checked", "true");
    await waitFor(() => expect(toastCall("Guardado: Reunión agendada")).toBeTruthy());
    expect(h.record).toHaveBeenCalledWith(expect.anything(), uuid(1), "meeting", false);
    const opts = toastCall("Guardado: Reunión agendada")![1] as unknown as {
      action: { label: string; onClick: () => void };
      duration: number;
    };
    expect(opts.action.label).toBe("Deshacer");
    expect(opts.duration).toBe(5000);

    // Varo V2: the read after saving may still bring the old value; the chip stays lit and the count moved.
    await waitFor(() => expect(h.loadCheck.mock.calls.length).toBeGreaterThan(1));
    expect(chip).toHaveAttribute("aria-checked", "true");
    expect(within(block()).queryByText("1 sin marcar")).toBeNull();

    // Undo goes back to what it was (none), only while the stored row is the very mark it made (T15, T16, C4).
    h.current.mockResolvedValue(saved(uuid(1), "meeting"));
    await act(async () => opts.action.onClick());
    await waitFor(() =>
      expect(h.record).toHaveBeenLastCalledWith(expect.anything(), uuid(1), null, false),
    );
  });

  it("an old «Deshacer» never revives an older value (T15)", async () => {
    h.loadCheck.mockResolvedValue({ suggestions: [sug(1)], outcomes: [], names: {} });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    fireEvent.click(within(group(1)).getByRole("radio", { name: "Respondió" }));
    await waitFor(() => expect(toastCall("Guardado: Respondió")).toBeTruthy());
    const opts = toastCall("Guardado: Respondió")![1] as unknown as {
      action: { onClick: () => void };
    };
    h.current.mockResolvedValue(saved(uuid(1), "no_reply"));
    await act(async () => opts.action.onClick());
    await waitFor(() =>
      expect(
        toastCall("Ya cambió en otra pestaña o la marcó otra persona: no deshice nada."),
      ).toBeTruthy(),
    );
    expect(h.record).toHaveBeenCalledTimes(1);
  });

  it("same value marked again by someone else: the old «Deshacer» does not apply either (C4)", async () => {
    h.loadCheck.mockResolvedValue({ suggestions: [sug(1)], outcomes: [], names: {} });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    fireEvent.click(within(group(1)).getByRole("radio", { name: "Respondió" }));
    await waitFor(() => expect(toastCall("Guardado: Respondió")).toBeTruthy());
    const opts = toastCall("Guardado: Respondió")![1] as unknown as {
      action: { onClick: () => void };
    };
    h.current.mockResolvedValue(saved(uuid(1), "replied", "ana", "2026-12-14T11:00:00Z"));
    await act(async () => opts.action.onClick());
    await waitFor(() =>
      expect(
        toastCall("Ya cambió en otra pestaña o la marcó otra persona: no deshice nada."),
      ).toBeTruthy(),
    );
    expect(h.record).toHaveBeenCalledTimes(1);
  });

  it("touching the lit chip clears it (undo by touch)", async () => {
    h.loadCheck.mockResolvedValue({
      suggestions: [sug(1)],
      outcomes: [outcome(1, "objection")],
      names: {},
    });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    fireEvent.click(within(group(1)).getByRole("radio", { name: /Objeción/ }));
    await waitFor(() =>
      expect(h.record).toHaveBeenCalledWith(expect.anything(), uuid(1), null, false),
    );
    await waitFor(() => expect(toastCall("Resultado quitado")).toBeTruthy());
  });

  it("a failed mark goes back and says why, never the raw error (E5, E6)", async () => {
    h.loadCheck.mockResolvedValue({ suggestions: [sug(1)], outcomes: [], names: {} });
    h.record.mockRejectedValue({ code: "42501", message: "new row violates row-level security" });
    h.errText.mockResolvedValue(
      "Esta sugerencia volvió a estar pendiente: decídela de nuevo para marcar su resultado.",
    );
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    const chip = within(group(1)).getByRole("radio", { name: "Respondió" });
    fireEvent.click(chip);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Esta sugerencia volvió a estar pendiente: decídela de nuevo para marcar su resultado.",
        { id: `outcome-error:${uuid(1)}` },
      ),
    );
    // C2: its own notice (never the id of the last «Guardado», whose «Deshacer» it would inherit).
    expect(toast.dismiss).toHaveBeenCalledWith(`outcome:${uuid(1)}`);
    expect(chip).toHaveAttribute("aria-checked", "false");
  });

  it("5 shown, then «Ver todas (7)» opens in place with aria-expanded", async () => {
    h.loadCheck.mockResolvedValue({
      suggestions: [1, 2, 3, 4, 5, 6, 7].map((n) => sug(n)),
      outcomes: [],
      names: {},
    });
    wrap(<HowDidItGo />);
    await screen.findByText("Llamar a la cuenta 1");
    expect(within(block()).getAllByRole("listitem")).toHaveLength(5);
    const more = screen.getByRole("button", { name: "Ver todas (7)" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(within(block()).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Ver menos" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("nothing approved in 30 days, or only resolved ones: no block (E2, D8)", async () => {
    h.loadCheck.mockResolvedValue({
      suggestions: [sug(1, { updated_at: ago(31) }), sug(2, { status: "resolved" })],
      outcomes: [],
      names: {},
    });
    const { container } = wrap(<HowDidItGo />);
    await waitFor(() => expect(h.loadCheck).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("a failed read says so inside the block with «Reintentar» (E3)", async () => {
    h.loadCheck.mockRejectedValue(new Error("Failed to fetch"));
    wrap(<HowDidItGo />);
    expect(await screen.findByText("No pudimos cargar tus resultados.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});

// ─── Métricas ────────────────────────────────────────────────────────────────────────────────────
describe("Métricas panel (D4, D10, CA3)", () => {
  it("four rows in order, the total and the reopened apart; never a percentage", async () => {
    h.counts.mockResolvedValue([
      { outcome: "replied", accepted: true, n: 5 },
      { outcome: "meeting", accepted: true, n: 3 },
      { outcome: "no_reply", accepted: true, n: 10 },
      { outcome: "replied", accepted: false, n: 2 },
    ]);
    wrap(<OutcomeCountsPanel quarter="2026-Q4" />);
    await screen.findByText("18 resultados marcados", { exact: false });
    const rows = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["Reunión agendada3", "Respondió5", "Objeción0", "Sin respuesta10"]);
    expect(
      screen.getByText(
        "18 resultados marcados · Además, 2 de sugerencias que se reabrieron (no suman arriba)",
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("%");
    const [, , from, to] = h.counts.mock.calls[0]!;
    expect([(from as Date).toISOString(), (to as Date).toISOString()]).toEqual([
      "2026-10-01T00:00:00.000Z",
      "2027-01-01T00:00:00.000Z",
    ]);
  });

  it("nothing marked: a quiet line with the way to Sugerencias, no zeros (E2)", async () => {
    h.counts.mockResolvedValue([]);
    wrap(<OutcomeCountsPanel quarter="2026-Q4" />);
    expect(
      await screen.findByText(/Todavía no hay resultados marcados en 2026-Q4/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir a Sugerencias" })).toHaveAttribute(
      "href",
      "/inbox",
    );
    expect(screen.queryByRole("listitem")).toBeNull();
  });
});

// ─── Local migration ─────────────────────────────────────────────────────────────────────────────
describe("local migration when /inbox opens (D3, D11, CA2)", () => {
  function Host() {
    useLocalOutcomeMigration();
    return null;
  }
  const seed = (log: Record<string, unknown>) =>
    localStorage.setItem("nokko-outcomes:o1", JSON.stringify(log));

  it("uploads, says it in the person's words, keeps the log and leaves a dated mark (T8)", async () => {
    seed({
      [uuid(1)]: { outcome: "replied", at: ago(3), edited: true },
      [uuid(2)]: { outcome: "meeting", at: ago(2), edited: false },
    });
    h.migrate.mockResolvedValue({
      uploaded: 4,
      outside: 2,
      failed: 0,
      waiting: 1,
      waitingIds: [uuid(2)],
    });
    wrap(<Host />);
    await waitFor(() =>
      expect(
        toastCall(
          "Subimos 4 resultados que tenías sólo en este navegador. Ahora los ve tu equipo.",
        ),
      ).toBeTruthy(),
    );
    expect(h.migrate.mock.calls[0]![1].map((e: { id: string }) => e.id).sort()).toEqual([
      uuid(1),
      uuid(2),
    ]);
    const opts = toastCall(
      "Subimos 4 resultados que tenías sólo en este navegador. Ahora los ve tu equipo.",
    )![1] as unknown as { description: string; duration: number };
    expect(opts.description).toBe("2 quedaron fuera porque esas sugerencias no se aceptaron.");
    expect(opts.duration).toBe(8000);
    // The mark keeps the date and the still undecided ones, which go next time (C1).
    const mark = JSON.parse(localStorage.getItem("nokko-outcomes-migrated:o1:me")!);
    expect(mark.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(mark.pending).toEqual([uuid(2)]);
    expect(localStorage.getItem("nokko-outcomes:o1")).toContain(uuid(1));

    // Same page, opened again: it does not run twice (T9).
    cleanup();
    wrap(<Host />);
    await act(async () => {});
    expect(h.migrate).toHaveBeenCalledTimes(1);
  });
});

describe("local migration, partial failure (T10)", () => {
  it("a failure keeps the mark where it was, so the rest goes next time", async () => {
    vi.resetModules();
    const { useLocalOutcomeMigration: fresh } =
      await import("@/components/outcomes/use-local-outcome-migration");
    function Host() {
      fresh();
      return null;
    }
    localStorage.setItem(
      "nokko-outcomes:o1",
      JSON.stringify({ [uuid(9)]: { outcome: "no_reply", at: ago(1), edited: false } }),
    );
    h.migrate.mockResolvedValue({ uploaded: 3, outside: 0, failed: 2, waiting: 0, waitingIds: [] });
    wrap(<Host />);
    await waitFor(() => expect(h.migrate).toHaveBeenCalled());
    await waitFor(() =>
      expect(
        vi
          .mocked(toast)
          .mock.calls.some(
            (c) =>
              (c[1] as { description?: string } | undefined)?.description ===
              "No pudimos subir 2; lo intentamos de nuevo la próxima vez que abras Sugerencias.",
          ),
      ).toBe(true),
    );
    expect(localStorage.getItem("nokko-outcomes-migrated:o1:me")).toBeNull();
  });
});

// ─── Equipo ──────────────────────────────────────────────────────────────────────────────────────
describe("Equipo: Resultado column (D6, D8, E9)", () => {
  const boardRow = (n: number, user_id: string | null, status = "approved") => ({
    ...sug(n, { user_id, status }),
    body: "",
    priority: 2,
    action: null,
    snoozed_until: null,
  });
  beforeEach(() => {
    h.tables = {
      suggestions: [boardRow(1, "ana"), boardRow(2, null), boardRow(3, "me", "resolved")],
      org_members: [{ user_id: "ana" }, { user_id: "me" }],
      profiles: [
        { id: "ana", full_name: "Ana" },
        { id: "me", full_name: "Yo" },
      ],
    };
    h.loadOutcomes.mockResolvedValue([outcome(1, "replied", "ana")]);
  });
  const filter = async (value: string) => {
    // The board opens on «Abiertas»: approved rows appear once the filter asks for them.
    await waitFor(() => expect(screen.getByText(/hechas/)).toHaveTextContent("2 hechas"));
    fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), { target: { value } });
    await screen.findAllByText("Llamar a la cuenta 1");
  };
  const table = () => screen.getByRole("table");

  it("only with «Hechas» or «Resueltas solas»", async () => {
    h.tables.suggestions = [boardRow(1, "ana", "pending")];
    wrap(<SuggestionBoard />);
    await screen.findAllByText("Llamar a la cuenta 1");
    expect(within(table()).queryByText("Resultado")).toBeNull();
    expect(h.loadOutcomes).not.toHaveBeenCalled();
  });

  it("a leader corrects any row with chips (sm in the table)", async () => {
    wrap(<SuggestionBoard />);
    await filter("approved");
    expect(within(table()).getByText("Resultado")).toBeInTheDocument();
    const g = await within(table()).findByRole("radiogroup", {
      name: "Resultado de: Llamar a la cuenta 1",
    });
    expect(within(g).getByRole("radio", { name: /Respondió/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(within(table()).getByRole("radiogroup", { name: "Resultado de: Llamar a la cuenta 2" }));
  });

  it("someone who may not correct sees quiet text, never dimmed chips; resolved ones too (D8)", async () => {
    h.roles = ["ae"];
    wrap(<SuggestionBoard />);
    await filter("approved");
    await within(table()).findByText("marcó Ana");
    expect(within(table()).getByText("marcó Ana").parentElement).toHaveTextContent(
      /^Respondiómarcó Ana$/,
    );
    expect(
      within(table()).queryByRole("radiogroup", { name: "Resultado de: Llamar a la cuenta 1" }),
    ).toBeNull();
    // Unassigned: anyone of the team corrects it.
    expect(
      within(table()).getByRole("radiogroup", { name: "Resultado de: Llamar a la cuenta 2" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), {
      target: { value: "resolved" },
    });
    expect(
      await within(table()).findByRole("radiogroup", {
        name: "Resultado de: Llamar a la cuenta 3",
      }),
    ).toBeInTheDocument();
  });
});
