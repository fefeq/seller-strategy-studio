// Sugerencias as the one queue (specs/cola-unica): the book from md up, the deck below, one undo window for both
// widths, one set of buttons per kind. Fictional data; the loader and every server decider are mocked.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";
import { decisionQueue, emptyRows, type QueueRows, type QueueSource } from "@/lib/decision-queue";

const h = vi.hoisted(() => ({
  mobile: false,
  roles: ["owner"],
  rows: null as unknown,
  failed: [] as string[],
  /** The whole read throws (offline, session). */
  down: false,
  decide: vi.fn(),
  agentAction: vi.fn(),
  approval: vi.fn(),
  apply: vi.fn(),
  applySuggestion: vi.fn(),
  undo: vi.fn(),
  reject: vi.fn(),
  hand: vi.fn(),
  openAgent: vi.fn(),
  decided: { rows: [] as unknown[], hiddenStrategy: false },
  decidedError: false,
  refresh: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/lib/decision-queue-data", () => ({
  loadDecisionQueue: async () => {
    if (h.down) throw new Error("Sin conexión");
    return {
      items: decisionQueue(h.rows as QueueRows, { userId: "u1", roles: h.roles }).filter(
        (i) =>
          !h.failed.includes(
            { suggestion: "suggestions", action: "actions", pilot: "actions" }[i.kind as string] ??
              (i.kind === "approval" ? "approvals" : "strategy"),
          ),
      ),
      failed: [...h.failed],
      asked: ["suggestions", "actions", "approvals", "strategy"],
    };
  },
}));
vi.mock("@/lib/decided-suggestions", () => ({
  loadDecided: async () => {
    if (h.decidedError) throw new Error("boom");
    return h.decided;
  },
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(f)
            : () => chain(),
      },
    );
  return { supabase: { from: () => chain() } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => h.mobile }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/agent.functions", () => ({
  decideSuggestion: h.decide,
  decideAgentAction: h.agentAction,
  refreshSuggestions: h.refresh,
}));
vi.mock("@/lib/approvals.functions", () => ({ decideApprovalNow: h.approval }));
vi.mock("@/lib/strategy.functions", () => ({
  applyStrategyChange: h.apply,
  applyStrategySuggestion: h.applySuggestion,
  rejectStrategyChange: h.reject,
  doneByHandStrategyChange: h.hand,
  undoStrategyChange: h.undo,
}));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: h.openAgent }) }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

import { PartialErrorStrip, QueueView } from "@/components/queue/queue-view";

// ─── fixtures ────────────────────────────────────────────────────────────────────────────────────
const sug = (id: string, priority = 2, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Operativa ${id}`,
  body: `Por qué ${id}`,
  priority,
  link: null,
  action: null,
  created_at: "2026-11-20T00:00:00Z",
  detector: "meddpicc_gaps",
  dedupe_key: `m:${id}`,
  strategy: null,
  user_id: "u1",
  ...extra,
});
const strategic = (
  id: string,
  action_type: "strategy_change" | "experiment" | "commercial_action" = "strategy_change",
) => {
  const b = buildStrategySuggestion({
    element: "icp",
    kind: "create",
    action_type,
    cause: id,
    priority: 2,
    title: `Estratégica ${id}`,
    body: "texto",
    evidence: [{ table: "deals", id: "d1", label: "Deal 1" }],
  });
  return sug(id, b.priority, {
    title: b.title,
    body: b.body,
    detector: b.detector,
    dedupe_key: b.dedupe_key,
    strategy: b.strategy,
  });
};
const action = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  tool: "create_task",
  args: {},
  source: "mcp",
  summary: `Crear tarea ${id}`,
  conversation_id: null,
  created_at: "2026-11-19T00:00:00Z",
  ...extra,
});
const step = (id: string, tool: string, label: string) =>
  action(id, {
    tool,
    source: "autopilot",
    args: { account_id: "acc1" },
    summary: `Piloto automático · ${label}`,
    created_at: `2026-11-19T00:00:0${id.slice(-1)}Z`,
  });
const approval = (id: string) => ({
  id,
  kind: "other",
  title: `Descuento ${id}`,
  evidence: "Pide un 10 %",
  created_by: null,
  created_at: "2026-11-18T00:00:00Z",
});
const change = (id: string, op = "update") => ({
  id,
  suggestion_id: "x",
  element: "icp",
  op,
  target_table: op === "manual" ? null : "icp_profiles",
  values: { industries: "Logística" },
  base: { industries: "Retail" },
  created_at: "2026-11-17T00:00:00Z",
});

const rows = (r: Partial<QueueRows>) => {
  const origins = { x: { title: "Origen", status: "approved", strategy: null } };
  h.rows = { ...emptyRows(), accountNames: { acc1: "Acme" }, origins, ...r };
};
const drop = (id: string) => {
  const r = h.rows as QueueRows;
  r.suggestions = r.suggestions.filter((x) => x.id !== id);
  r.actions = r.actions.filter((x) => x.id !== id);
  r.approvals = r.approvals.filter((x) => x.id !== id);
  r.changes = r.changes.filter((x) => x.id !== id);
};

// ─── helpers ─────────────────────────────────────────────────────────────────────────────────────
const tick = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
let client: QueryClient;
const open = async (initialKey?: string) => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const r = render(
    <QueryClientProvider client={client}>
      <PartialErrorStrip />
      <QueueView initialKey={initialKey} />
    </QueryClientProvider>,
  );
  await tick(10);
  return r;
};
const detail = () => screen.getByRole("region", { name: "Detalle de la decisión" });
const list = () => screen.getByRole("listbox", { name: "Lo que espera tu decisión" });
const options = () => within(list()).getAllByRole("option");
const button = (name: string | RegExp) => within(detail()).getByRole("button", { name });
const press = async (key: string, target: Element | Window = window) => {
  fireEvent.keyDown(target, { key });
  await tick();
};
const undoToast = () => {
  const call = vi
    .mocked(toast)
    .mock.calls.filter((c) => (c[1] as { action?: unknown })?.action)
    .at(-1)!;
  return {
    text: String(call[0]),
    opts: call[1] as { description: string; action: { label: string; onClick: () => void } },
  };
};

beforeEach(() => {
  vi.useFakeTimers();
  globalThis.localStorage?.clear();
  h.mobile = false;
  h.roles = ["owner"];
  h.failed = [];
  h.down = false;
  h.decided = { rows: [], hiddenStrategy: false };
  h.decidedError = false;
  rows({});
  for (const f of [h.decide, h.agentAction, h.approval, h.apply, h.reject, h.hand, h.openAgent])
    f.mockReset();
  for (const f of [vi.mocked(toast), vi.mocked(toast.success), vi.mocked(toast.error)])
    f.mockClear();
  h.decide.mockImplementation(async ({ data }: { data: { id: string } }) => {
    drop(data.id);
    return { message: "ok" };
  });
  h.agentAction.mockImplementation(async ({ data }: { data: { id: string; decision: string } }) => {
    drop(data.id);
    return { status: data.decision === "confirm" ? "confirmed" : "cancelled", result: "" };
  });
  h.approval.mockImplementation(async ({ data }: { data: { id: string; decision: string } }) => {
    drop(data.id);
    return { estado: data.decision === "apply" ? "applied" : "skipped" };
  });
  for (const f of [h.apply, h.reject, h.hand])
    f.mockImplementation(async ({ data }: { data: { id: string } }) => {
      drop(data.id);
      return { ok: true, message: "ok" };
    });
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
});
afterEach(() => vi.useRealTimers());

// ─── the book ────────────────────────────────────────────────────────────────────────────────────
describe("the book (md and up)", () => {
  beforeEach(() => {
    rows({
      suggestions: [sug("s1", 1)],
      actions: [action("g1")],
      approvals: [approval("a1")],
      changes: [change("c1")],
    });
  });

  it("one list with every kind, its origin and spend in words, and the first one open", async () => {
    await open();
    expect(options()).toHaveLength(4);
    expect(options()[0]!).toHaveAccessibleName(
      /^Urgente, Operativa s1, Huecos de MEDDPICC, no gasta/,
    );
    const text = list().textContent!;
    for (const w of ["Asistente de IA", "Aprobación", "Cambio de estrategia"])
      expect(text).toContain(w);
    for (const w of ["Urgencia", "Qué espera tu decisión", "De dónde", "Gasta", "Hace"])
      expect(screen.getByText(w)).toBeInTheDocument();
    expect(screen.getByText("↑↓ para moverte · ↵ la principal · E no")).toBeInTheDocument();
    expect(within(detail()).getByText("Operativa s1")).toBeInTheDocument();
    expect(within(detail()).getByText("Por qué ahora")).toBeInTheDocument();
  });

  it("«Hace» never splits «2 meses» in two lines (D19, V10)", async () => {
    await open();
    const age = options()[0]!.lastElementChild!;
    expect(age.className).toContain("whitespace-nowrap");
    expect(options()[0]!.className).toContain("7.75rem_4rem]");
  });

  it("each kind has the buttons its decider has, and only those", async () => {
    await open();
    fireEvent.click(options()[1]!);
    // P-058: verb + object; a bare «Cancelar» reads as closing the panel.
    expect(button(/^Confirmar acción$/)).toBeInTheDocument();
    expect(button(/^Descartar acción$/)).toBeInTheDocument();
    expect(within(detail()).queryByRole("button", { name: /^Cancelar$/ })).toBeNull();
    expect(within(detail()).queryByRole("button", { name: /Más tarde/ })).toBeNull();
    fireEvent.click(options()[2]!);
    expect(button(/^Aplicar/)).toBeInTheDocument();
    expect(button(/^Rechazar/)).toBeInTheDocument();
    expect(within(detail()).getByText("Pide un 10 %")).toBeInTheDocument();
    fireEvent.click(options()[3]!);
    expect(button(/^Aplicar/)).toBeInTheDocument();
    expect(button(/^Rechazar/)).toBeInTheDocument();
    // specs/bucle-visible D6, S12: «Antes | Propuesto» with the field's label, never its key.
    const diff = within(detail()).getByRole("group", { name: "Sectores, antes y propuesto" });
    expect(diff.textContent).toContain("Retail");
    expect(diff.textContent).toContain("Logística");
    expect(detail().textContent).not.toContain("industries");
  });

  it("nothing runs before the 5 s window; the row leaves at once and the next one is selected (CA7)", async () => {
    await open();
    fireEvent.click(options()[1]!);
    await press("Enter");
    expect(options()).toHaveLength(3);
    expect(within(detail()).getByText("Descuento a1")).toBeInTheDocument();
    const t = undoToast();
    expect(t.text).toBe("Confirmado · Crear tarea g1");
    expect(t.opts.description).toBe("Se aplica en 5 s");
    expect(t.opts.action.label).toBe("Deshacer");
    await tick(4000);
    expect(undoToast().opts.description).toBe("Se aplica en 1 s");
    expect(h.agentAction).not.toHaveBeenCalled();
    await tick(1100);
    expect(h.agentAction).toHaveBeenCalledTimes(1);
    expect(h.agentAction).toHaveBeenCalledWith({ data: { id: "g1", decision: "confirm" } });
  });

  it("«Deshacer» and Z bring it back to its place and nothing is ever sent", async () => {
    await open();
    fireEvent.click(options()[1]!);
    await press("Enter");
    act(() => undoToast().opts.action.onClick());
    expect(options()).toHaveLength(4);
    expect(options()[1]!).toHaveAttribute("aria-selected", "true");
    await press("e");
    await press("z");
    expect(options()).toHaveLength(4);
    await tick(6000);
    expect(h.agentAction).not.toHaveBeenCalled();
  });

  it("leaving the screen inside the window decides nothing (T15)", async () => {
    const r = await open();
    await press("e");
    r.unmount();
    await tick(6000);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("a failed decision returns the row, selected, with a readable error", async () => {
    h.decide.mockRejectedValueOnce(new Error("Algo falló"));
    await open();
    await press("e");
    await tick(5100);
    expect(toast.error).toHaveBeenCalledWith("Algo falló");
    expect(options()).toHaveLength(4);
    expect(options()[0]!).toHaveAttribute("aria-selected", "true");
  });

  it("approvals and strategy changes go through their own server deciders", async () => {
    await open();
    fireEvent.click(options()[2]!);
    await press("Enter");
    await tick(5100);
    expect(h.approval).toHaveBeenCalledWith({ data: { id: "a1", decision: "apply" } });
    fireEvent.click(options()[2]!);
    await press("e");
    await tick(5100);
    expect(h.reject).toHaveBeenCalledWith({ data: { id: "c1" } });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it("a manual change says «Lo hice a mano»", async () => {
    rows({ changes: [change("c1", "manual")] });
    await open();
    fireEvent.click(button(/^Lo hice a mano/));
    await tick(5100);
    expect(h.hand).toHaveBeenCalledWith({ data: { id: "c1" } });
    expect(h.apply).not.toHaveBeenCalled();
  });

  it("needs_confirmation asks before overwriting what a person wrote (S17, E16, specs/bucle-visible E10)", async () => {
    h.apply.mockResolvedValueOnce({ ok: false, code: "needs_confirmation", message: "x" });
    rows({ changes: [change("c1")] });
    await open();
    await press("Enter");
    await tick(5100);
    expect(h.apply).toHaveBeenLastCalledWith({ data: { id: "c1" } });
    expect(within(detail()).getByRole("alert").textContent).toBe(
      "Tu equipo escribió «Retail» en Sectores. ¿Lo sustituyes por «Logística»?",
    );
    // No shortcut answers it: only a deliberate click.
    await press("Enter");
    await tick(5100);
    expect(h.apply).toHaveBeenCalledTimes(1);
    // D15 (2): «Dejar el actual» rejects the change, so it leaves and does not come back.
    fireEvent.click(button("Dejar el actual"));
    await tick(5100);
    expect(h.apply).toHaveBeenCalledTimes(1);
    expect(h.reject).toHaveBeenCalledWith({ data: { id: "c1" } });
  });

  it("«Sustituir» sends overwrite: true", async () => {
    h.apply.mockResolvedValueOnce({ ok: false, code: "needs_confirmation", message: "x" });
    rows({ changes: [change("c1")] });
    await open();
    await press("Enter");
    await tick(5100);
    fireEvent.click(button("Sustituir"));
    await tick(5100);
    expect(h.apply).toHaveBeenLastCalledWith({ data: { id: "c1", overwrite: true } });
  });

  it("a confirmed spending read keeps its full result until «Cerrar» (S11, E14)", async () => {
    h.agentAction.mockImplementation(async () => {
      drop("g1");
      return { status: "confirmed", result: "Hecho: Buscar en la web.\nResultado largo pagado" };
    });
    rows({ actions: [action("g1", { tool: "research_account", summary: "Buscar en la web" })] });
    await open();
    await press("Enter");
    await tick(5100);
    const block = screen.getByRole("region", { name: "Resultado" });
    expect(block.textContent).toContain("Resultado largo pagado");
    expect(screen.getByText("Estás al día")).toBeInTheDocument();
    // specs/ui-amigable capa 4 (E-4.6): the «al día» empty carries its piece.
    expect(document.querySelectorAll('[data-illustration="al-dia"]')).toHaveLength(1);
    // V6: the empty's buttons are the default size, not «sm» (the link's classes are covered in list-copy.test.ts).
    expect(screen.getByRole("button", { name: "Buscar sugerencias ahora" }).className).toContain(
      "md:h-10",
    );
    fireEvent.click(within(block).getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("region", { name: "Resultado" })).toBeNull();
  });

  it("decided elsewhere: it leaves and the screen says so (E15, CA6)", async () => {
    await open();
    drop("s1");
    await tick(30_100);
    expect(options()).toHaveLength(3);
    expect(screen.getByText(/Ya se decidió en otro lugar/)).toBeInTheDocument();
  });

  it("a refresh never reorders under the cursor: what is new goes to the end", async () => {
    rows({ suggestions: [sug("s2", 2)] });
    await open();
    (h.rows as QueueRows).suggestions.push(sug("s9", 1));
    await tick(30_100);
    expect(options().map((o) => o.getAttribute("aria-label")!.split(", ")[1])).toEqual([
      "Operativa s2",
      "Operativa s9",
    ]);
  });
});

// ─── states ──────────────────────────────────────────────────────────────────────────────────────
describe("states", () => {
  it("«Estás al día» only with everything read, after the window of the last one (T10)", async () => {
    rows({ suggestions: [sug("s1")] });
    await open();
    await press("e");
    expect(screen.queryByText("Estás al día")).toBeNull();
    await tick(5100);
    expect(screen.getByText("Estás al día")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buscar sugerencias ahora" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ir al pipeline" })).toBeInTheDocument();
  });

  it("a source that failed is named, with «Reintentar», and never «Estás al día» (S10, E7)", async () => {
    h.failed = ["approvals"] satisfies QueueSource[];
    await open();
    expect(
      screen.getByText("No pude leer las aprobaciones. Lo demás está abajo."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Estás al día")).toBeNull();
    h.failed = [];
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await tick(10);
    expect(screen.getByText("Estás al día")).toBeInTheDocument();
  });

  it("all sources failed is an error screen (E8)", async () => {
    h.failed = ["suggestions", "actions", "approvals", "strategy"];
    await open();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Estás al día")).toBeNull();
  });
});

// ─── suggestions inside the queue ────────────────────────────────────────────────────────────────
describe("a suggestion keeps what it did", () => {
  it("E discards, H snoozes and Enter does it", async () => {
    rows({ suggestions: [sug("a", 1), sug("b", 2), sug("c", 3)] });
    await open();
    await press("e");
    await press("h");
    await press("Enter");
    await tick(5100);
    expect(h.decide.mock.calls.map((c) => c[0].data)).toEqual([
      { id: "a", decision: "dismiss" },
      { id: "b", decision: "snooze" },
      { id: "c", decision: "approve" },
    ]);
  });

  it("accepting a suggestion says where its outcome is marked; dismissing does not (specs/sugerencia-resultado)", async () => {
    rows({ suggestions: [sug("a", 1), sug("b", 2)] });
    await open();
    await press("e");
    await press("Enter");
    await tick(5100);
    const calls = vi.mocked(toast.success).mock.calls;
    expect(calls).toContainEqual([
      "ok",
      { description: "Cuando sepas cómo salió, márcalo en «¿Cómo salió?»." },
    ]);
    expect(calls.filter((c) => c[1] !== undefined)).toHaveLength(1);
  });

  it("an experiment opens its form first: no window, no decision", async () => {
    rows({ suggestions: [strategic("x", "experiment")] });
    await open();
    await press("Enter");
    expect(screen.getByText("Crear el experimento")).toBeInTheDocument();
    await tick(5100);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("the optional reason travels with the decision; typing never triggers shortcuts", async () => {
    rows({ suggestions: [strategic("s")] });
    await open();
    const input = within(detail()).getByLabelText("Motivo de tu decisión (opcional)");
    fireEvent.change(input, { target: { value: " No aplica " } });
    await press("e", input);
    expect(vi.mocked(toast)).not.toHaveBeenCalled();
    fireEvent.click(button(/^Descartar/));
    await tick(5100);
    expect(h.decide).toHaveBeenCalledWith({
      data: { id: "s", decision: "dismiss", reason: "No aplica" },
    });
  });

  it("a question is answered with the agent, never «Marcar como hecha» (CA9, E17)", async () => {
    rows({
      suggestions: [
        sug("q", 2, {
          detector: "setup_question",
          title: "¿Quién decide la compra?",
          body: "¿Quién decide la compra?\n\nPregunta abierta de la IA al proponer tu configuración. Respóndela con «Resolver» o llévala a Debates si hay que decidir entre varias posturas.",
        }),
      ],
    });
    await open();
    expect(within(detail()).queryByRole("button", { name: /Marcar como hecha/ })).toBeNull();
    expect(detail().textContent).not.toContain("«Resolver»");
    expect(button(/^Descartar/)).toBeInTheDocument();
    await press("Enter");
    expect(h.openAgent).toHaveBeenCalled();
    await tick(5100);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("shows the causal chain and the editable draft, without outcome chips", async () => {
    rows({
      suggestions: [
        sug("a", 1, {
          tier: "Tier 1 · ABM",
          hypothesis: "Las logísticas renuevan cuando operaciones ve el ahorro",
          signal: "Nuevo director de operaciones",
          signalSource: "LinkedIn",
          signalAge: "hace 2 días",
          draftMessage: "Hola Diego:\n\nUn saludo",
          pedagogyReason: "Un cambio en operaciones reabre la renovación.",
        }),
      ],
    });
    await open();
    const d = within(detail());
    expect(d.getByText("Tier 1 · ABM")).toBeInTheDocument();
    expect(
      d.getByText("Nuevo director de operaciones · LinkedIn · hace 2 días"),
    ).toBeInTheDocument();
    expect(d.getByText(/Por qué este ángulo ahora/)).toBeInTheDocument();
    const box = d.getByLabelText("Borrador");
    fireEvent.change(box, { target: { value: "Hola Diego, ¿qué tal? Te escribo corto." } });
    await press("e", box);
    expect(
      d.getByText("Editado · aprendiendo tu estilo y registrando variante"),
    ).toBeInTheDocument();
    // specs/sugerencia-resultado (U3, T18): the outcome is marked after accepting, in «¿Cómo salió?», never here.
    expect(d.queryByRole("button", { name: "Reunión agendada" })).toBeNull();
    expect(d.queryByRole("radio", { name: "Reunión agendada" })).toBeNull();
    expect(detail().textContent).not.toContain("Capturar resultado");
    await tick(5100);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("«Resolver con el agente» opens the agent", async () => {
    rows({ suggestions: [sug("a")] });
    await open();
    fireEvent.click(button("Resolver con el agente"));
    expect(h.openAgent).toHaveBeenCalled();
  });
});

// ─── the pilot ───────────────────────────────────────────────────────────────────────────────────
describe("the pilot item (D13, D17, S19)", () => {
  beforeEach(() => {
    rows({
      actions: [
        step("p1", "complete_account", "Completar datos"),
        step("p2", "research_account", "Investigar la web"),
        step("p3", "find_account_contacts", "Buscar contactos"),
      ],
      costs: { complete_account: [{ currency: "USD", value: 0.12 }] },
    });
  });

  it("removing and returning a step recounts the total and the button (E12)", async () => {
    await open();
    expect(options()).toHaveLength(1);
    expect(button(/^Confirmar 3 pasos/)).toBeInTheDocument();
    expect(detail().textContent).toContain("Al menos");
    expect(detail().textContent).toContain("2 pasos sin dato");
    expect(
      within(detail()).getByText("Lo que gasta empieza cuando vencen los 5 s para deshacer."),
    ).toBeInTheDocument();
    fireEvent.click(button(/^Quitar paso: Investigar la web/));
    expect(button(/^Confirmar 2 pasos/)).toBeInTheDocument();
    expect(detail().textContent).toContain("quitado, se cancela al confirmar");
    fireEvent.click(button(/^Devolver paso: Investigar la web/));
    expect(button(/^Confirmar 3 pasos/)).toBeInTheDocument();
    expect(h.agentAction).not.toHaveBeenCalled();
  });

  it("confirming cancels the removed step and confirms the rest, only after the window", async () => {
    await open();
    fireEvent.click(button(/^Quitar paso: Investigar la web/));
    await press("Enter");
    await tick(4000);
    expect(h.agentAction).not.toHaveBeenCalled();
    await tick(1100);
    expect(h.agentAction.mock.calls.map((c) => c[0].data)).toEqual([
      { id: "p2", decision: "cancel" },
      { id: "p1", decision: "confirm" },
      { id: "p3", decision: "confirm" },
    ]);
  });

  it("with no step left the main button is off and says why (E13)", async () => {
    await open();
    for (const name of ["Completar datos", "Investigar la web", "Buscar contactos"])
      fireEvent.click(button(new RegExp(`^Quitar paso: ${name}`)));
    expect(button("Quita menos pasos o cancela")).toBeDisabled();
    await press("Enter");
    await tick(5100);
    expect(h.agentAction).not.toHaveBeenCalled();
    fireEvent.click(button(/^Cancelar todo/));
    await tick(5100);
    expect(h.agentAction.mock.calls.map((c) => c[0].data.decision)).toEqual([
      "cancel",
      "cancel",
      "cancel",
    ]);
  });
});

// ─── the deck ────────────────────────────────────────────────────────────────────────────────────
describe("the deck (below md)", () => {
  beforeEach(() => {
    h.mobile = true;
  });
  const bar = () => within(screen.getByRole("group", { name: "Decidir" }));

  it("one card, word buttons and the gestures of its kind (CA8)", async () => {
    rows({ suggestions: [sug("s1", 1)], actions: [action("g1")] });
    await open();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.getByText("1 de 2")).toBeInTheDocument();
    expect(screen.getByText("→ sí · ← no · ↑ más tarde")).toBeInTheDocument();
    for (const name of ["Marcar como hecha", "Más tarde", "Descartar"])
      expect(bar().getByRole("button", { name })).toBeInTheDocument();
    fireEvent.click(bar().getByRole("button", { name: "Descartar" }));
    await tick();
    expect(screen.getByText("2 de 2")).toBeInTheDocument();
    expect(screen.getByText("→ sí · ← no")).toBeInTheDocument();
    expect(bar().queryByRole("button", { name: "Más tarde" })).toBeNull();
    await tick(5100);
    expect(h.decide).toHaveBeenCalledWith({ data: { id: "s1", decision: "dismiss" } });
  });

  it("arrows decide and Z undoes, with the same window", async () => {
    rows({ actions: [action("g1")] });
    await open();
    await press("ArrowRight");
    await press("z");
    await tick(5100);
    expect(h.agentAction).not.toHaveBeenCalled();
    await press("ArrowLeft");
    await tick(5100);
    expect(h.agentAction).toHaveBeenCalledWith({ data: { id: "g1", decision: "cancel" } });
  });

  it("the pilot card is not swiped: it is decided with buttons", async () => {
    rows({ actions: [step("p1", "complete_account", "Completar datos")] });
    await open();
    expect(screen.getByText("Esta carta se decide con botones")).toBeInTheDocument();
    await press("ArrowRight");
    await press("ArrowLeft");
    await tick(5100);
    expect(h.agentAction).not.toHaveBeenCalled();
    expect(bar().getByRole("button", { name: "Confirmar 1 paso" })).toBeInTheDocument();
  });

  it("an experiment's «Abrir y completar» opens the form and the card stays", async () => {
    rows({ suggestions: [strategic("x", "experiment")] });
    await open();
    fireEvent.click(bar().getByRole("button", { name: "Abrir y completar" }));
    expect(screen.getByText("Crear el experimento")).toBeInTheDocument();
    await tick(5100);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("a strategic card shows level, sample and evidence links, and says «Aceptar»", async () => {
    rows({ suggestions: [strategic("a")] });
    await open();
    expect(screen.getByText(/Muestra:/)).toBeInTheDocument();
    expect(within(document.querySelector("details")!).getAllByRole("link")).toHaveLength(1);
    for (const name of ["Aceptar", "Más tarde", "Descartar"])
      expect(bar().getByRole("button", { name })).toBeInTheDocument();
  });

  it("CA-7: at most 7 strategic cards", async () => {
    rows({ suggestions: Array.from({ length: 10 }, (_, i) => strategic(`s${i}`)) });
    await open();
    expect(screen.getByText("1 de 7")).toBeInTheDocument();
  });
});

// ─── round 2 of the review ───────────────────────────────────────────────────────────────────────
describe("a refresh that fails never covers or revives the queue", () => {
  it("with the queue on screen, a failed refresh warns and keeps it", async () => {
    rows({ suggestions: [sug("a")] });
    await open();
    h.down = true;
    await tick(33_000);
    expect(options()).toHaveLength(1);
    expect(screen.getByText(/No pude actualizar/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    h.down = false;
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    await tick(10);
    expect(screen.queryByText(/No pude actualizar/)).toBeNull();
  });

  it("a read where every source fails keeps what was already there", async () => {
    rows({ suggestions: [sug("a")] });
    await open();
    h.failed = ["suggestions", "actions", "approvals", "strategy"];
    await tick(33_000);
    expect(options()).toHaveLength(1);
  });

  it("what was decided stays out until a good read says otherwise", async () => {
    rows({ suggestions: [sug("a"), sug("b")] });
    await open();
    h.decide.mockImplementationOnce(async () => {
      drop("a");
      h.down = true;
      return { message: "ok" };
    });
    await press("e");
    await tick(8_000);
    expect(options()).toHaveLength(1);
    expect(list().textContent).not.toContain("Operativa a");
    h.down = false;
    await tick(33_000);
    expect(options()).toHaveLength(1);
  });

  it("if the good read still brings it, it comes back", async () => {
    rows({ suggestions: [sug("a"), sug("b")] });
    await open();
    h.decide.mockImplementationOnce(async () => {
      h.down = true;
      return { message: "ok" };
    });
    await press("e");
    await tick(8_000);
    expect(options()).toHaveLength(1);
    h.down = false;
    await tick(33_000);
    expect(options()).toHaveLength(2);
  });

  it("«Ya se decidió en otro lugar» goes away by itself", async () => {
    rows({ suggestions: [sug("a"), sug("b")] });
    await open();
    drop("a");
    await tick(30_100);
    expect(screen.getByText(/Ya se decidió en otro lugar/)).toBeInTheDocument();
    await tick(8_100);
    expect(screen.queryByText(/Ya se decidió en otro lugar/)).toBeNull();
  });
});

describe("round 2: deciding", () => {
  const pilot = () =>
    rows({
      actions: [
        step("p1", "complete_account", "Completar datos"),
        step("p2", "research_account", "Investigar la web"),
      ],
    });

  it.each([
    ["throws", async () => Promise.reject(new Error("red"))],
    ["answers «failed»", async () => ({ status: "failed", result: "no" })],
    ["was already running", async () => ({ status: "confirmed", result: "" })],
  ])("D17: if cancelling a removed step %s, nothing else is confirmed", async (_n, answer) => {
    h.agentAction.mockImplementation(answer);
    pilot();
    await open();
    fireEvent.click(button(/^Quitar paso: Investigar la web/));
    await press("Enter");
    await tick(8_000);
    expect(h.agentAction.mock.calls.map((c) => c[0].data)).toEqual([
      { id: "p2", decision: "cancel" },
    ]);
    expect(toast.error).toHaveBeenCalledWith(
      "No pude quitar «Investigar la web». No he confirmado ningún paso.",
    );
  });

  it("an approval someone else decided is not announced as «Aplicado»", async () => {
    h.approval.mockImplementation(async () => {
      drop("a1");
      return {
        estado: "applied",
        mensaje: "Esa aprobación ya estaba decidida.",
        ya_decidida: true,
      };
    });
    rows({ approvals: [approval("a1")] });
    await open();
    await press("Enter");
    await tick(5100);
    expect(vi.mocked(toast).mock.calls.at(-1)![0]).toBe("Ya se decidió en otro lugar");
    expect(toast.success).not.toHaveBeenCalledWith("Aplicado");
  });
});

describe("D22 and D23 on screen", () => {
  const stage = (move: { deal: string | null; stage: string | null }) =>
    rows({
      approvals: [
        {
          ...approval("a1"),
          kind: "stage_change",
          title: "Solo una nota",
          evidence: JSON.stringify({ deal_id: "d1", stage: "won" }),
        },
      ],
      moves: { a1: { dealId: "d1", ...move } },
    });

  it("a stage change shows deal and destination, with no shortcut", async () => {
    stage({ deal: "Acme · renovación", stage: "Ganado" });
    await open();
    expect(detail().textContent).toContain("Acme · renovación");
    expect(detail().textContent).toContain("Ganado");
    expect(button("Aplicar")).not.toHaveAttribute("aria-keyshortcuts");
    await press("Enter");
    await press("e");
    await tick(6_000);
    expect(h.approval).not.toHaveBeenCalled();
    fireEvent.click(button("Aplicar"));
    await tick(5100);
    expect(h.approval).toHaveBeenCalledWith({ data: { id: "a1", decision: "apply" } });
  });

  it("without the deal or the stage it cannot be applied, only rejected", async () => {
    stage({ deal: null, stage: "Ganado" });
    await open();
    expect(button("Aplicar")).toBeDisabled();
    expect(button("Rechazar")).toBeEnabled();
  });

  it("on the phone the card of a stage change is not swiped", async () => {
    h.mobile = true;
    stage({ deal: "Acme", stage: "Ganado" });
    await open();
    expect(screen.getByText("Esta carta se decide con botones")).toBeInTheDocument();
    await press("ArrowRight");
    await tick(6_000);
    expect(h.approval).not.toHaveBeenCalled();
  });

  it("a change saved by someone other than who accepted it says who", async () => {
    rows({
      changes: [{ ...change("c1"), created_by: "u9" }],
      people: { u9: "Ana Ruiz" },
      acceptedBy: { x: ["u1"] },
    });
    await open();
    expect(detail().textContent).toContain("Propuesto por Ana R.");
    expect(options()[0]!).toHaveAccessibleName(/Propuesto por Ana R\./);
  });
});

// ─── specs/bucle-visible: a review proposal with a change ───────────────────────────────────────
const proposal = (
  id: string,
  o: {
    sample?: number;
    op?: "update" | "create";
    values?: Record<string, string | number | null>;
    before?: Record<string, string | number | null>;
    ifAccepted?: string | null;
  } = {},
) => {
  const n = o.sample ?? 11;
  const b = buildStrategySuggestion({
    element: "segment",
    kind: "change",
    action_type: "strategy_change",
    cause: `review:${id}`,
    priority: 2,
    title: `Sube el win rate objetivo ${id}`,
    body: "Cuerpo largo que no se muestra con el antes y después.",
    evidence: Array.from({ length: n }, (_, i) => ({
      table: "deals",
      id: `d${i}`,
      label: `Deal ${i}`,
    })),
    change: {
      table: "segments",
      op: o.op ?? "update",
      ...(o.op === "create" ? {} : { id: "seg1" }),
      values: o.values ?? { win_rate_target: 30 },
    },
    why: {
      happened: ["Mid-market: 3 deals nuevos (+2 vs. la semana pasada)"],
      if_accepted:
        o.ifAccepted === undefined ? "El objetivo de Mid-market pasa a 30." : o.ifAccepted,
      before: o.before ?? { win_rate_target: 25 },
    },
  });
  return sug(id, b.priority, {
    title: b.title,
    body: b.body,
    detector: b.detector,
    dedupe_key: b.dedupe_key,
    strategy: b.strategy,
    user_id: null,
  });
};

describe("a review proposal (specs/bucle-visible P16)", () => {
  beforeEach(() => {
    h.applySuggestion.mockReset();
    h.undo.mockReset();
    h.applySuggestion.mockImplementation(async ({ data }: { data: { id: string } }) => {
      drop(data.id);
      return {
        ok: true,
        changeId: "chg1",
        undoUntil: "2026-12-15T16:34:00.000Z",
        message: "Estrategia actualizada",
      };
    });
  });

  it("shows what happened, «Antes | Propuesto» in words and «Si aceptas», with one primary (T5, CA4)", async () => {
    rows({ suggestions: [proposal("p1")] });
    await open();
    const d = detail();
    expect(d.textContent).toContain("Del agente · por la revisión con IA");
    expect(within(d).getByText("Qué pasó")).toBeInTheDocument();
    expect(d.textContent).toContain("Mid-market: 3 deals nuevos");
    expect(d.textContent).toContain("Basado en 11 datos");
    const diff = within(d).getByRole("group", { name: "Win rate objetivo, antes y propuesto" });
    expect(diff.textContent).toContain("25");
    expect(diff.textContent).toContain("30");
    expect(d.textContent).toContain("Si aceptas: El objetivo de Mid-market pasa a 30.");
    expect(d.textContent).not.toMatch(/win_rate_target|→/);
    expect(button(/^Aplicar/)).toBeInTheDocument();
    expect(button(/^Rechazar/)).toBeInTheDocument();
    expect(button(/^Más tarde/)).toBeInTheDocument();
    expect(
      within(d).queryByRole("button", { name: /Resolver con el agente|Descartar/ }),
    ).toBeNull();
  });

  it("with few records says «Temprano»; a create reads «No existe», an empty value «Sin valor» (T7)", async () => {
    rows({
      suggestions: [
        proposal("p1", { sample: 6 }),
        proposal("p2", { op: "create", values: { name: "Fintech" }, before: {} }),
        proposal("p3", {
          values: { notes: "Foco en logística" },
          before: { notes: null },
          ifAccepted: null,
        }),
      ],
    });
    await open();
    expect(detail().textContent).toContain("Temprano · basado en 6 datos");
    fireEvent.click(options().find((o) => o.textContent?.includes("p2"))!);
    expect(
      within(detail()).getByRole("group", { name: "Nombre del segmento, antes y propuesto" })
        .textContent,
    ).toContain("No existe");
    fireEvent.click(options().find((o) => o.textContent?.includes("p3"))!);
    expect(
      within(detail()).getByRole("group", { name: "Notas del segmento, antes y propuesto" })
        .textContent,
    ).toContain("Sin valor");
    expect(detail().textContent).not.toContain("Si aceptas");
  });

  it("«Aplicar» is one server action; the same notice turns into «Estrategia actualizada» with its limit (T8, CA5)", async () => {
    rows({ suggestions: [proposal("p1")] });
    await open();
    fireEvent.click(button(/^Aplicar/));
    expect(undoToast().text).toBe("Aplicando · Sube el win rate objetivo p1");
    await tick(5100);
    expect(h.applySuggestion).toHaveBeenCalledWith({ data: { id: "p1" } });
    expect(h.decide).not.toHaveBeenCalled();
    const [text, opts] = vi.mocked(toast.success).mock.calls.at(-1)! as [
      string,
      { id: string; description: string; action: { label: string; onClick: () => void } },
    ];
    expect(text).toBe("Estrategia actualizada");
    expect(opts.id).toBe("queue:s:p1");
    expect(opts.description).toMatch(/^Puedes deshacerlo hasta el 15 dic, \d\d:34$/);
    expect(opts.action.label).toBe("Deshacer");
    h.undo.mockResolvedValueOnce({ ok: true, message: "Deshecho." });
    opts.action.onClick();
    await tick();
    expect(h.undo).toHaveBeenCalledWith({ data: { id: "chg1" } });
  });

  it("a failure says so with a readable error and the item comes back (T9, E8)", async () => {
    h.applySuggestion.mockResolvedValueOnce({
      ok: false,
      code: "write",
      message: "No pude aplicar el cambio; no se ha modificado nada.",
    });
    rows({ suggestions: [proposal("p1")] });
    await open();
    await press("Enter");
    await tick(5100);
    expect(toast.error).toHaveBeenCalledWith(
      "No pude aplicar el cambio; no se ha modificado nada.",
    );
    expect(options()).toHaveLength(1);
  });

  it("a value written by a person: the change it created asks «Sustituir», without shortcuts (T10, S10)", async () => {
    h.applySuggestion.mockImplementationOnce(async () => {
      drop("p1");
      (h.rows as QueueRows).changes = [
        {
          id: "chg1",
          suggestion_id: "p1",
          element: "segment",
          op: "update",
          target_table: "segments",
          values: { win_rate_target: 30 },
          base: { win_rate_target: 25 },
          created_at: "2026-12-14T07:00:00Z",
        },
      ];
      (h.rows as QueueRows).origins = { p1: { title: "Sube", status: "approved", strategy: {} } };
      return { ok: false, code: "needs_confirmation", changeId: "chg1", message: "x" };
    });
    rows({ suggestions: [proposal("p1")] });
    await open();
    await press("Enter");
    await tick(5100);
    await tick(10);
    expect(within(detail()).getByRole("alert").textContent).toBe(
      "Tu equipo escribió «25» en Win rate objetivo. ¿Lo sustituyes por «30»?",
    );
    fireEvent.click(button("Sustituir"));
    await tick(5100);
    expect(h.apply).toHaveBeenLastCalledWith({ data: { id: "chg1", overwrite: true } });
  });

  it("«Rechazar» offers the chips; one chosen goes in the reason, none costs nothing (T12, D7)", async () => {
    rows({ suggestions: [proposal("p1"), proposal("p2")] });
    await open();
    await press("e");
    const t = undoToast();
    expect(t.text).toBe("Rechazado · Sube el win rate objetivo p1");
    const desc = render(<>{t.opts.description as unknown as React.ReactNode}</>);
    expect(desc.container.textContent).toContain("Si quieres, dinos por qué:");
    for (const chip of ["No aplica", "No es prioridad", "Dato equivocado"])
      expect(within(desc.container).getByRole("button", { name: chip })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    fireEvent.click(within(desc.container).getByRole("button", { name: "No aplica" }));
    desc.unmount();
    await tick(5100);
    expect(h.decide).toHaveBeenLastCalledWith({
      data: { id: "p1", decision: "dismiss", reason: "No aplica" },
    });
    await press("e");
    await tick(5100);
    expect(h.decide).toHaveBeenLastCalledWith({ data: { id: "p2", decision: "dismiss" } });
  });

  it("/inbox?item= opens that item; an unknown one shows the queue without error (T22, D15)", async () => {
    rows({ suggestions: [sug("s1", 1), proposal("p1")] });
    await open("s:p1");
    expect(within(detail()).getByRole("heading", { level: 2 }).textContent).toBe(
      "Sube el win rate objetivo p1",
    );
    cleanup();
    await open("s:nope");
    expect(options()).toHaveLength(2);
    expect(within(detail()).getByRole("heading", { level: 2 }).textContent).toBe("Operativa s1");
  });

  it("an AE never sees it, nor by the deep link (T19, T22, D13)", async () => {
    h.roles = ["ae"];
    rows({ suggestions: [sug("s1", 1), proposal("p1")] });
    await open("s:p1");
    expect(screen.queryByText(/Sube el win rate objetivo/)).toBeNull();
  });
});

// ─── specs/sugerencias-contexto ─────────────────────────────────────────────────────────────────
const block = () => screen.queryByRole("region", { name: "Decidir en grupo" });
const inBlock = () => within(block()!);
const six = (extra: Record<string, unknown> = {}) =>
  ["a", "b", "c", "d", "e", "f"].map((id, n) =>
    sug(id, 2, { created_at: `2026-11-2${9 - n}T00:00:00Z`, ...extra }),
  );

describe("the signal (CA1, E1)", () => {
  it("opens «Por qué ahora» with the signal, the body's datum and the record", async () => {
    rows({
      suggestions: [
        sug("a", 1, {
          detector: "stale_deal",
          body: "14 días sin actividad. Llama hoy.",
          link: "/deals?deal=1",
        }),
        sug("b", 2, { detector: "meeting_no_notes", body: "" }),
        sug("c", 3, { detector: "brand_new", body: "Algo pasó" }),
      ],
    });
    await open();
    const d = () => detail().textContent!;
    expect(d()).toContain("Señal: Deal sin movimiento · 14 días sin actividad.");
    expect(d()).toContain("Llama hoy.");
    expect(within(detail()).getByRole("link", { name: "Abrir el registro" })).toBeInTheDocument();
    fireEvent.click(options()[1]!);
    expect(d()).toContain("Señal: Reunión sin notas · sin dato");
    fireEvent.click(options()[2]!);
    expect(d()).toContain("Señal: Sugerencia · Algo pasó");
    expect(d()).not.toContain("brand_new");
    expect(list().textContent).toContain("Deal sin movimiento");
  });

  it("on the phone the card says the signal in its record and before the text", async () => {
    h.mobile = true;
    rows({
      suggestions: [sug("a", 1, { detector: "stale_deal", body: "14 días sin actividad." })],
    });
    await open();
    expect(document.body.textContent).toContain(
      "Señal: Deal sin movimiento · 14 días sin actividad.",
    );
  });
});

describe("deciding a group by signal (CA3)", () => {
  it("six leave at once with one notice; nothing is sent before 5 s (E2)", async () => {
    rows({ suggestions: six() });
    await open();
    expect(block()!.textContent).toContain("Esta señal se repite en 6 sugerencias");
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    await tick();
    expect(screen.queryByRole("listbox")).toBeNull();
    const t = undoToast();
    expect(t.text).toBe("Descartadas 6");
    expect(t.opts.description).toBe("Se aplica en 5 s");
    const ids = vi.mocked(toast).mock.calls.map((c) => (c[1] as { id: string }).id);
    expect(new Set(ids)).toEqual(new Set(["queue:group:meddpicc_gaps"]));
    await tick(4000);
    expect(h.decide).not.toHaveBeenCalled();
    await tick(1100);
    expect(h.decide).toHaveBeenCalledTimes(6);
    expect(h.decide.mock.calls.every((c) => c[0].data.decision === "dismiss")).toBe(true);
    expect(toast.success).toHaveBeenCalledWith("Descartaste 6 sugerencias.");
  });

  it("Z and «Deshacer» bring the whole group back and nothing is sent", async () => {
    rows({ suggestions: six() });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Aprobar las 6/ }));
    await tick();
    expect(undoToast().text).toBe("Aprobadas 6");
    await press("z");
    expect(options()).toHaveLength(6);
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    act(() => undoToast().opts.action.onClick());
    expect(options()).toHaveLength(6);
    await tick(6000);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("leaving inside the window decides nothing (E7)", async () => {
    rows({ suggestions: six() });
    const r = await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    r.unmount();
    await tick(6000);
    expect(h.decide).not.toHaveBeenCalled();
  });

  it("↵ only decides the one that is open", async () => {
    rows({ suggestions: six() });
    await open();
    await press("Enter");
    await tick(5100);
    expect(h.decide).toHaveBeenCalledTimes(1);
  });

  it("«Ver cuáles» takes one out; with none marked the buttons are off (E3)", async () => {
    rows({ suggestions: six() });
    await open();
    const see = inBlock().getByRole("button", { name: "Ver cuáles" });
    expect(see).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(see);
    expect(see).toHaveAttribute("aria-expanded", "true");
    const boxes = () => inBlock().getAllByRole("checkbox");
    expect(boxes()).toHaveLength(6);
    fireEvent.click(inBlock().getByRole("checkbox", { name: /Operativa c/ }));
    expect(block()!.textContent).toContain("se repite en 5 sugerencias");
    for (const b of boxes()) if (b.getAttribute("aria-checked") === "true") fireEvent.click(b);
    expect(block()!.textContent).toContain("Ninguna marcada");
    expect(inBlock().getByRole("button", { name: /^Descartar/ })).toBeDisabled();
    expect(inBlock().getByRole("button", { name: /^Aprobar/ })).toBeDisabled();
    for (const b of boxes()) fireEvent.click(b);
    fireEvent.click(inBlock().getByRole("checkbox", { name: /Operativa c/ }));
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 5/ }));
    await tick(5100);
    expect(h.decide.mock.calls.map((c) => c[0].data.id).sort()).toEqual(["a", "b", "d", "e", "f"]);
    expect(options()).toHaveLength(1);
  });

  it("says how many stay out and never touches them (E4)", async () => {
    const paid = sug("pay", 3, { action: { tool: "research_account", args: {} } });
    const form = { ...strategic("frm", "experiment"), priority: 3, detector: "meddpicc_gaps" };
    rows({ suggestions: [...six(), paid, form] });
    await open();
    expect(block()!.textContent).toContain("se repite en 6 sugerencias");
    expect(block()!.textContent).toContain(
      "2 quedan fuera: tienen un cambio propuesto, un formulario, gastan saldo o están asignadas a otra persona.",
    );
    fireEvent.click(inBlock().getByRole("button", { name: /^Aprobar las 6/ }));
    await tick(5100);
    expect(h.decide.mock.calls.map((c) => c[0].data.id)).not.toContain("pay");
    expect(h.decide.mock.calls.map((c) => c[0].data.id)).not.toContain("frm");
    expect(options()).toHaveLength(2);
  });

  it("no block for a group of one or an unknown signal", async () => {
    rows({
      suggestions: [
        sug("a"),
        sug("x", 3, { detector: "brand_new" }),
        sug("y", 3, { detector: "brand_new" }),
      ],
    });
    await open();
    expect(block()).toBeNull();
    fireEvent.click(options()[1]!);
    expect(block()).toBeNull();
  });

  it("one failure does not stop the rest; the failed ones come back (E6)", async () => {
    rows({ suggestions: six() });
    h.decide.mockImplementation(async ({ data }: { data: { id: string } }) => {
      if (data.id === "b") return { status: "dismissed", message: "Ya estaba gestionada" };
      if (data.id === "c") throw new Error("Sugerencia no encontrada");
      drop(data.id);
      return { message: "ok" };
    });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    await tick(5100);
    expect(h.decide).toHaveBeenCalledTimes(6);
    expect(vi.mocked(toast).mock.calls.at(-1)![0]).toBe(
      "Descartaste 4 de 6. 1 ya estaba gestionada. 1 no se pudo: Sugerencia no encontrada",
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(options()).toHaveLength(2);
    await tick(10_000);
    expect(h.decide).toHaveBeenCalledTimes(6);
  });

  it("when all fail it says why and the six come back", async () => {
    rows({ suggestions: six() });
    h.decide.mockRejectedValue(new Error("Sin conexión con el servidor"));
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Aprobar las 6/ }));
    await tick(5100);
    expect(toast.error).toHaveBeenCalledWith(
      "No pude aprobar las 6 sugerencias: Sin conexión con el servidor",
    );
    expect(options()).toHaveLength(6);
  });

  it("on the phone «Ver cuáles» is a bottom sheet", async () => {
    h.mobile = true;
    rows({ suggestions: six() });
    await open();
    expect(block()!.textContent).toContain("se repite en 6 sugerencias");
    fireEvent.click(inBlock().getByRole("button", { name: "Ver cuáles" }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getAllByRole("checkbox")).toHaveLength(6);
    fireEvent.click(within(sheet).getByRole("button", { name: /^Descartar las 6/ }));
    await tick(5100);
    expect(h.decide).toHaveBeenCalledTimes(6);
  });
});

describe("«Decididas» (CA2, E8, E9)", () => {
  const decidedRow = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    state: "Descartada",
    strategic: false,
    decidedAt: "2026-11-20T12:00:00Z",
    decidedBy: null,
    reason: null,
    item: {
      kind: "suggestion",
      key: `s:${id}`,
      id,
      priority: 2,
      title: `Operativa ${id}`,
      origin: "Sugerencia",
      createdAt: "2026-11-01T00:00:00Z",
      spend: { text: "No gasta", spends: false },
      row: sug(id),
    },
    ...extra,
  });
  const go = async () => {
    fireEvent.click(screen.getByRole("radio", { name: "Decididas" }));
    await tick(10);
  };

  it("read only: who and why on strategic, only state and date on operational", async () => {
    rows({ suggestions: [sug("z")] });
    h.decided = {
      rows: [
        decidedRow("st", {
          strategic: true,
          decidedBy: "Ana Ruiz",
          reason: "No es prioridad",
          item: { ...decidedRow("st").item, title: "Crea un ICP", row: strategic("st") },
        }),
        decidedRow("op", { state: "Aprobada", decidedAt: null }),
      ],
      hiddenStrategy: false,
    };
    await open();
    expect(screen.getByRole("radio", { name: /Por decidir 1/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await go();
    const d = () => screen.getByRole("region", { name: "Detalle de lo decidido" });
    expect(d().textContent).toContain("Decidió");
    expect(d().textContent).toContain("Ana Ruiz");
    expect(d().textContent).toContain("No es prioridad");
    expect(within(d()).queryByRole("button", { name: /Aceptar|Descartar|Aprobar/ })).toBeNull();
    expect(within(d()).queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Operativa op/ }));
    expect(d().textContent).not.toContain("Decidió");
    expect(d().textContent).toContain("sin dato");
    expect(
      screen.getAllByText("En las sugerencias operativas guardamos solo el estado y la fecha."),
    ).toHaveLength(1);
    await press("e");
    await tick(6000);
    expect(h.decide).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: /Por decidir/ }));
    expect(options()).toHaveLength(1);
  });

  it("empty, without permission and failed with «Reintentar»", async () => {
    h.decidedError = true;
    await open();
    await go();
    await tick(2000);
    expect(screen.getByRole("alert").textContent).toContain(
      "No pudimos cargar lo que decidiste. Revisa tu conexión y reintenta.",
    );
    h.decidedError = false;
    h.decided = { rows: [], hiddenStrategy: true };
    fireEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Reintentar" }));
    await tick(10);
    expect(
      screen.getByText("Todavía no decidiste nada. Lo que apruebes o descartes aparecerá aquí."),
    ).toBeInTheDocument();
    expect(screen.getByText("Tu rol no ve las decisiones de estrategia.")).toBeInTheDocument();
  });
});

describe("review of the group (C3, C5, V2)", () => {
  const two = (tool: string) =>
    ["a", "b"].map((id) =>
      sug(id, 2, {
        detector: "past_close_date",
        action: { tool, args: { close_date: "2027-01-13" } },
      }),
    );

  it("«Ver cuáles» says what approving each one does", async () => {
    rows({ suggestions: two("update_deal") });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: "Ver cuáles" }));
    expect(inBlock().getAllByText(/Mueve el cierre al 13 ene 2027/)).toHaveLength(2);
  });

  it("one marked reads in singular", async () => {
    rows({ suggestions: six() });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: "Ver cuáles" }));
    for (const b of inBlock().getAllByRole("checkbox").slice(1)) fireEvent.click(b);
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar 1/ }));
    await tick(5100);
    expect(toast.success).toHaveBeenCalledWith("Descartaste 1 sugerencia.");
  });

  it("all handled by someone else is not an error", async () => {
    rows({ suggestions: six() });
    h.decide.mockResolvedValue({ status: "dismissed", message: "Ya estaba gestionada" });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    await tick(5100);
    expect(vi.mocked(toast).mock.calls.at(-1)![0]).toBe("Las 6 ya estaban gestionadas.");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("on the phone the result notice goes up too (V2)", async () => {
    h.mobile = true;
    const width = window.innerWidth;
    window.innerWidth = 375;
    rows({ suggestions: six() });
    await open();
    fireEvent.click(inBlock().getByRole("button", { name: /^Descartar las 6/ }));
    await tick(5100);
    expect(toast.success).toHaveBeenCalledWith("Descartaste 6 sugerencias.", {
      position: "top-center",
    });
    window.innerWidth = width;
  });
});

describe("«Decididas» after the review (V3, V9)", () => {
  it("a strategic row with no reason only says who; loading has the shape of the book", async () => {
    h.decided = {
      rows: [
        {
          id: "st",
          state: "Aprobada",
          strategic: true,
          decidedAt: "2026-11-20T12:00:00Z",
          decidedBy: "Leo Demo",
          reason: null,
          item: {
            kind: "suggestion",
            key: "s:st",
            id: "st",
            priority: 2,
            title: "Crea un ICP",
            origin: "Sugerencia",
            createdAt: "2026-11-01T00:00:00Z",
            spend: { text: "No gasta", spends: false },
            row: strategic("st"),
          },
        },
      ],
      hiddenStrategy: false,
    };
    await open();
    fireEvent.click(screen.getByRole("radio", { name: "Decididas" }));
    expect(document.querySelector("[data-skeleton]")).not.toBeNull();
    expect(screen.getByText("Estado")).toBeInTheDocument();
    await tick(10);
    const row = screen.getByRole("button", { name: /Crea un ICP/ });
    expect(row.textContent).toContain("Decidió Leo Demo");
    expect(row.textContent).not.toContain("Motivo");
    expect(screen.getByRole("region", { name: "Detalle de lo decidido" }).textContent).toContain(
      "Sin motivo escrito",
    );
  });
});
