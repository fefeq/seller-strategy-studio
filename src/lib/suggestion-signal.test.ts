// specs/sugerencias-contexto CA1, CA3 (E1, E4): the label of each signal and who goes in a group. Fictional data.
import { describe, expect, it } from "vitest";
import { decisionQueue, emptyRows, type QueueItem } from "@/lib/decision-queue";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";
import {
  actionLabel,
  originLabel,
  signalGroup,
  signalLabel,
  splitSignal,
} from "@/lib/suggestion-signal";

const EXPECTED: [string, string][] = [
  ["stale_deal", "Deal sin movimiento"],
  ["deal_stale", "Deal sin movimiento"],
  ["past_close_date", "Cierre vencido"],
  ["meddpicc_gaps", "Huecos de MEDDPICC"],
  ["no_decision_maker", "Sin decisor"],
  ["meeting_no_prep", "Reunión sin preparar"],
  ["meeting_no_notes", "Reunión sin notas"],
  ["late_lead", "Lead sin respuesta"],
  ["followup_sequence", "Seguimiento pendiente"],
  ["low_coverage", "Cobertura de pipeline baja"],
  ["account_missing_key", "Cuenta sin datos clave"],
  ["account_signal", "Novedad en la cuenta"],
  ["account_cooling", "Cuenta que se enfría"],
  ["account_researched", "Cuenta investigada"],
  ["lead_enriched", "Lead enriquecido"],
  ["meeting_prepped", "Reunión preparada"],
  ["unassigned_accounts", "Cuentas sin dueño"],
  ["product_qualified", "Uso de producto alto"],
  ["usage_drop", "Caída de uso"],
  ["trial_conversion", "Conversión de prueba baja"],
  ["registration_expiring", "Registro por vencer"],
  ["setup_incomplete", "Configuración incompleta"],
  ["onboarding_stalled", "Puesta en marcha detenida"],
  ["discoveries", "Nuevos descubiertos"],
  ["plays_diagnosis", "Diagnóstico de plays"],
  ["setup_question", "Pregunta para configurar"],
];

describe("signal labels (CA1)", () => {
  it.each(EXPECTED)("%s reads «%s»", (detector, label) => {
    expect(signalLabel(detector)).toBe(label);
  });
  it.each(["weekly_report", "strategy_icp", "brand_new", "toString", "__proto__", ""])(
    "an unknown detector (%s) reads «Sugerencia», never its key",
    (d) => expect(signalLabel(d)).toBe("Sugerencia"),
  );
});

describe("the datum of the signal is the body's own words (D3)", () => {
  it("first sentence is the datum, the rest stays below", () => {
    expect(splitSignal("14 días sin actividad. Llama al contacto.")).toEqual({
      datum: "14 días sin actividad.",
      rest: "Llama al contacto.",
    });
  });
  it("a line break also splits; «S.L. no» does not", () => {
    expect(splitSignal("Acme S.L. no responde\nEscribe otra vez")).toEqual({
      datum: "Acme S.L. no responde",
      rest: "Escribe otra vez",
    });
  });
  it.each([
    "El Sr. Pérez no responde",
    "La Dra. Ruiz pidió precio",
    "Acme S.A. Norte sigue parada",
    "Habla con J. García",
  ])("an abbreviation is not the end of the sentence: %s", (body) => {
    expect(splitSignal(`${body}. Llama hoy.`)).toEqual({ datum: `${body}.`, rest: "Llama hoy." });
  });
  it.each(["", "   \n "])("no body (%j) has no datum", (body) => {
    expect(splitSignal(body)).toEqual({ datum: null, rest: "" });
  });
});

const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `T ${id}`,
  body: "b",
  priority: 2,
  link: null,
  action: null,
  created_at: "2026-11-20T00:00:00Z",
  detector: "meddpicc_gaps",
  dedupe_key: `m:${id}`,
  strategy: null,
  user_id: "u1",
  ...extra,
});
const strategy = (action_type: "strategy_change" | "experiment", change = false) =>
  buildStrategySuggestion({
    element: "icp",
    kind: "create",
    action_type,
    cause: "c",
    priority: 2,
    title: "t",
    body: "b",
    evidence: [{ table: "deals", id: "d1", label: "Deal 1" }],
    ...(change
      ? {
          change: {
            table: "segments" as const,
            op: "update" as const,
            id: "s",
            values: { win_rate_target: 30 },
          },
        }
      : {}),
  }).strategy;

const queue = (rows: ReturnType<typeof row>[], roles = ["owner"]): QueueItem[] =>
  decisionQueue(
    { ...emptyRows(), suggestions: rows as never },
    { userId: "u1", roles },
    new Date("2026-11-21T00:00:00Z"),
  );
const byId = (items: QueueItem[], id: string) => items.find((i) => i.id === id)!;

describe("who goes in a group (CA3, E4)", () => {
  const rows = [
    ...["a", "b", "c", "d", "e"].map((id) => row(id)),
    row("chg", { strategy: strategy("strategy_change", true) }),
    row("frm", { strategy: strategy("experiment") }),
    row("pay", { action: { tool: "research_account", args: {} } }),
    row("other", { detector: "stale_deal" }),
  ];

  it("leaves out a change, a form and whatever spends, and counts them", () => {
    const items = queue(rows);
    const g = signalGroup(byId(items, "a"), items, ["owner"])!;
    expect(g.detector).toBe("meddpicc_gaps");
    expect(g.members.map((m) => m.id).sort()).toEqual(["a", "b", "c", "d", "e"]);
    expect(g.members[0]!.id).toBe("a");
    expect(g.excluded).toBe(3);
  });
  it.each(["chg", "frm", "pay"])("opening an excluded one (%s) shows no group", (id) => {
    const items = queue(rows);
    expect(signalGroup(byId(items, id), items, ["owner"])).toBeNull();
  });
  it("a group of one is no group", () => {
    const items = queue([row("a"), row("pay", { action: { tool: "research_account" } })]);
    expect(signalGroup(byId(items, "a"), items, ["owner"])).toBeNull();
  });
  it.each(["weekly_report", "brand_new", "setup_question"])(
    "%s never forms a group (unknown signal, or a question to answer)",
    (detector) => {
      const items = queue([row("a", { detector }), row("b", { detector })]);
      expect(signalGroup(byId(items, "a"), items, ["owner"])).toBeNull();
    },
  );
  it("what is assigned to someone else is not in the queue, so it is neither a member nor counted (D6)", () => {
    const items = queue([row("a"), row("b"), row("z", { user_id: "u9" })], ["ae"]);
    const g = signalGroup(byId(items, "a"), items, ["ae"])!;
    expect(g.members.map((m) => m.id).sort()).toEqual(["a", "b"]);
    expect(g.excluded).toBe(0);
  });
  it("a strategy change the role cannot accept stays out", () => {
    const items = queue(
      [row("a"), row("b"), row("s", { strategy: strategy("strategy_change") })],
      ["ae"],
    );
    expect(signalGroup(byId(items, "a"), items, ["ae"])!.excluded).toBe(1);
  });
});

describe("origin of a row (CA1)", () => {
  it("an operational one says its signal; a strategic one keeps its origin", () => {
    const items = queue([row("a"), row("s", { strategy: strategy("experiment") })]);
    expect(originLabel(byId(items, "a"))).toBe("Huecos de MEDDPICC");
    expect(originLabel(byId(items, "s"))).toBe("Sugerencia");
  });
});

describe("a group never generates with AI nor spends (C1)", () => {
  const withTool = (tool: string, detector = "meeting_no_prep") =>
    queue([
      row("a", { detector, action: { tool, args: {} } }),
      row("b", { detector, action: { tool, args: {} } }),
    ]);
  it.each(["prepare_meeting_brief", "research_account", "draft_followup", "a_tool_added_tomorrow"])(
    "%s is decided one by one",
    (tool) => {
      const items = withTool(tool);
      expect(signalGroup(byId(items, "a"), items, ["owner"])).toBeNull();
    },
  );
  it.each([
    "create_task",
    "update_deal",
    "update_lead",
    "update_account",
    "create_account",
    "set_play_enabled",
  ])("%s only writes data, so it can be grouped", (tool) => {
    const items = withTool(tool);
    expect(signalGroup(byId(items, "a"), items, ["owner"])!.members).toHaveLength(2);
  });
});

describe("what approving each one does, in words (C3)", () => {
  it.each([
    [null, "Se marca como hecha"],
    [{ tool: "update_deal", args: { close_date: "2027-01-13" } }, "Mueve el cierre al 13 ene 2027"],
    [{ tool: "update_deal", args: {} }, "Actualiza el deal"],
    [{ tool: "create_task", args: {} }, "Crea una tarea"],
    [{ tool: "update_lead", args: {} }, "Actualiza el lead"],
    [{ tool: "update_account", args: {} }, "Actualiza la cuenta"],
    [{ tool: "create_account", args: {} }, "Crea la cuenta"],
    [{ tool: "set_play_enabled", args: { enabled: true } }, "Activa un play"],
  ])("%j", (action, label) => {
    expect(actionLabel(action)).toBe(label);
  });
});
