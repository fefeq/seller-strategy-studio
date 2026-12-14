// specs/recorrido-guiado: the pure rules of the guided tour (escenarios T1–T9, T12, T14–T16, T23, T24).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  TOUR_STEPS,
  TOUR_TOASTS,
  afterMissing,
  bodyOf,
  exitPatch,
  menuEntry,
  neighbour,
  position,
  shouldAutoStart,
  stepsForRoles,
  type StartFacts,
  type TourRow,
} from "@/lib/tour";

const row = (extra: Partial<TourRow> = {}): TourRow => ({
  seen_at: null,
  dismissed_at: null,
  last_step: null,
  ...extra,
});
const DONE = { step: "roadmap" };
const HALF = { step: "diagnosis" };
const facts = (extra: Partial<StartFacts> = {}): StartFacts => ({
  hasOrg: true,
  demo: false,
  path: "/home",
  state: null,
  onboarding: { createdOrg: true, session: DONE },
  ...extra,
});
const NOW = "2026-12-11T10:00:00.000Z";
const OWNER = stepsForRoles(["owner"]);
const ids = (roles: string[]) => stepsForRoles(roles).map((s) => s.id);

describe("auto start (CA1, D8, D14, S8)", () => {
  it("T1 · the Owner who created the company, with the Puesta en marcha done, gets it", () => {
    expect(shouldAutoStart(facts())).toBe(true);
  });

  it("T2 · an invitee without a Puesta en marcha gets it, an invited Owner too (D14)", () => {
    expect(shouldAutoStart(facts({ onboarding: { createdOrg: false, session: null } }))).toBe(true);
  });

  it("T3 · an invitee who started it and did not finish waits until it is done", () => {
    expect(shouldAutoStart(facts({ onboarding: { createdOrg: false, session: HALF } }))).toBe(
      false,
    );
    expect(shouldAutoStart(facts({ onboarding: { createdOrg: false, session: DONE } }))).toBe(true);
  });

  it("T4 · the creator who left the Puesta en marcha, saved or not, sees nothing", () => {
    for (const session of [null, HALF, { step: null }])
      expect(shouldAutoStart(facts({ onboarding: { createdOrg: true, session } }))).toBe(false);
  });

  it("T5 · never on the Puesta en marcha, without a company, in demo or outside Inicio", () => {
    expect(shouldAutoStart(facts({ path: "/onboarding" }))).toBe(false);
    expect(shouldAutoStart(facts({ path: "/onboarding/completar" }))).toBe(false);
    expect(shouldAutoStart(facts({ hasOrg: false }))).toBe(false);
    expect(shouldAutoStart(facts({ demo: true }))).toBe(false);
    expect(shouldAutoStart(facts({ path: "/inbox" }))).toBe(false);
  });

  it("T6 · an unread or failed state or session never starts it", () => {
    expect(shouldAutoStart(facts({ state: undefined }))).toBe(false);
    expect(shouldAutoStart(facts({ onboarding: undefined }))).toBe(false);
  });

  it("T12/T24 · once seen or dismissed, nothing opens it again", () => {
    expect(shouldAutoStart(facts({ state: row({ seen_at: NOW }) }))).toBe(false);
    expect(shouldAutoStart(facts({ state: row({ dismissed_at: NOW }) }))).toBe(false);
    expect(shouldAutoStart(facts({ state: row() }))).toBe(true);
  });
});

describe("steps (CA2, D5, S6)", () => {
  it("T7 · Owner and Sales Leader see five steps; the others four, without the review", () => {
    expect(ids(["owner"])).toEqual([
      "home-today",
      "strategy-tabs",
      "strategy-review",
      "inbox-decide",
      "agent",
    ]);
    expect(ids(["sales_leader"])).toEqual(ids(["owner"]));
    for (const role of ["ae", "sdr", "deal_desk", "marketing", "se", "cs", "enablement"])
      expect(ids([role])).toEqual(["home-today", "strategy-tabs", "inbox-decide", "agent"]);
  });

  it("T8 · step 4 is one step with two exclusive anchors", () => {
    const four = TOUR_STEPS.find((s) => s.id === "inbox-decide")!;
    expect(four.path).toBe("/inbox");
    expect(four.variants.map((v) => v.anchor)).toEqual(["inbox-decide", "inbox-empty"]);
    expect(position(OWNER, [], "inbox-decide")).toEqual({ n: 4, total: 5 });
  });

  it("T9 · a missing anchor lowers the total and moves on in the same direction", () => {
    expect(position(OWNER, ["strategy-review"], "inbox-decide")).toEqual({ n: 3, total: 4 });
    expect(neighbour(OWNER, ["strategy-review"], "strategy-tabs", 1)?.id).toBe("inbox-decide");
    expect(neighbour(OWNER, ["strategy-review"], "inbox-decide", -1)?.id).toBe("strategy-tabs");
    expect(afterMissing(OWNER, [], "strategy-review", 1, true)).toEqual({
      type: "go",
      stepId: "inbox-decide",
      direction: 1,
    });
    expect(afterMissing(OWNER, [], "strategy-review", -1, true)).toEqual({
      type: "go",
      stepId: "strategy-tabs",
      direction: -1,
    });
    // Nothing before: it turns around. Nothing after: it ends; with nothing ever shown, it just closes.
    expect(afterMissing(OWNER, [], "home-today", -1, true)).toMatchObject({
      stepId: "strategy-tabs",
    });
    expect(afterMissing(OWNER, [], "agent", 1, true)).toEqual({ type: "finish" });
    const all = OWNER.map((s) => s.id);
    expect(afterMissing(OWNER, all.slice(0, 4), "agent", 1, false)).toEqual({ type: "close" });
  });
});

describe("exits (CA3, CA4, S9)", () => {
  it("T1 · opening marks seen_at once and keeps the first date", () => {
    expect(exitPatch({ type: "open" }, null, NOW)).toEqual({ seen_at: NOW });
    expect(exitPatch({ type: "open" }, row({ seen_at: "2026-01-01T00:00:00Z" }), NOW)).toEqual({});
  });

  it("an opening that never showed a card can be taken back", () => {
    expect(exitPatch({ type: "unseen" }, row({ seen_at: NOW }), NOW)).toEqual({ seen_at: null });
  });

  it("T12 · Saltar, Esc and leaving keep the step and never touch dismissed_at", () => {
    expect(exitPatch({ type: "step", stepId: "strategy-review" }, row(), NOW)).toEqual({
      last_step: "strategy-review",
    });
  });

  it("T15 · Terminar clears the step only", () => {
    expect(exitPatch({ type: "finish" }, row({ dismissed_at: NOW }), NOW)).toEqual({
      last_step: null,
    });
  });

  it("T16 · No mostrar más dismisses and clears the step", () => {
    expect(exitPatch({ type: "dismiss" }, row(), NOW)).toEqual({
      dismissed_at: NOW,
      last_step: null,
    });
  });

  it("T24 · saving the same exit twice writes the same values", () => {
    const first = exitPatch({ type: "finish" }, row(), NOW);
    expect(exitPatch({ type: "finish" }, row(first), NOW)).toEqual(first);
  });
});

describe("account menu (E14, D9)", () => {
  it("T14 · «Seguir recorrido · 3 de 5» with a saved step valid for the role", () => {
    expect(menuEntry(row({ last_step: "strategy-review" }), ["owner"])).toEqual({
      label: "Seguir recorrido",
      counter: "3 de 5",
      startAt: "strategy-review",
    });
  });

  it("T14 · «Ver recorrido» from step 1 when there is no row, no step or a step of another role", () => {
    const view = { label: "Ver recorrido", counter: null, startAt: "home-today" };
    expect(menuEntry(null, ["owner"])).toEqual(view);
    expect(menuEntry(row({ seen_at: NOW }), ["owner"])).toEqual(view);
    expect(menuEntry(row({ dismissed_at: NOW }), ["owner"])).toEqual(view);
    expect(menuEntry(row({ last_step: "strategy-review" }), ["ae"])).toEqual(view);
    expect(menuEntry(row({ last_step: "gone" }), ["owner"])).toEqual(view);
  });
});

describe("texts (CA6, D13)", () => {
  const bodies = TOUR_STEPS.flatMap((s) =>
    s.variants.flatMap((v) => [bodyOf(v, false), bodyOf(v, true)]),
  );
  const every = [
    ...bodies,
    ...TOUR_STEPS.flatMap((s) => s.variants.map((v) => v.title)),
    ...Object.values(TOUR_TOASTS).flatMap((t) => [t.title, t.description ?? ""]),
  ];

  it("T23 · bodies fit in two lines and nothing is in voseo", () => {
    for (const body of bodies) expect(body.length, body).toBeLessThanOrEqual(90);
    for (const text of every)
      expect(text).not.toMatch(
        /\b(vos|tenés|podés|elegí|pedí|mirá|hacé|querés|tocá|entrá)(?![a-záéíóúñ])/i,
      );
  });

  it("T23 · the agent step says ⌘J only from md up", () => {
    const agent = TOUR_STEPS.find((s) => s.id === "agent")!.variants[0]!;
    expect(bodyOf(agent, false)).toContain("⌘J");
    expect(bodyOf(agent, true)).not.toContain("⌘J");
  });

  it("T15/T16 · the notices are the ones of D13 and Varo", () => {
    expect(TOUR_TOASTS.finish).toEqual({
      title: "Recorrido terminado",
      description: "Puedes volver a verlo desde tu menú › Ver recorrido.",
    });
    expect(TOUR_TOASTS.skip.title).toBe("Puedes seguirlo desde tu menú › Seguir recorrido.");
    expect(TOUR_TOASTS.dismiss.title).toBe(
      "No volverá a aparecer solo. Puedes verlo desde tu menú › Ver recorrido.",
    );
  });
});

// specs/ui-amigable S2 · CA2: the agent step points at «Pregúntale a Nokko», at the top of the sidebar and of the rail.
describe("agent step anchored to «Pregúntale a Nokko» (capa 2)", () => {
  const agent = TOUR_STEPS.find((s) => s.id === "agent")!.variants[0]!;
  const sidebar = readFileSync("src/components/shell/sidebar.tsx", "utf8");
  const shell = readFileSync("src/routes/_authenticated/route.tsx", "utf8");

  it("names Nokko and opens beside the top of the sidebar on desktop, above the bottom bar on the phone", () => {
    expect(agent.anchor).toBe("agent");
    expect(agent.title).toBe("¿Dudas? Pregúntale a Nokko");
    expect(agent.place).toEqual({ side: "bottom", align: "start" });
    expect(agent.mobilePlace).toEqual({ side: "top", align: "end" });
  });
  it("the anchor lives on «Pregúntale a Nokko» in the full sidebar and in the rail", () => {
    expect(sidebar.match(/data-tour="agent"/g)).toHaveLength(2);
    expect(sidebar).toContain("Pregúntale a Nokko");
  });
  it("the desktop top bar no longer carries «Agente ⌘J»; only the mobile bottom bar keeps its own anchor (P8)", () => {
    const top = shell.slice(
      shell.indexOf("function TopBar("),
      shell.indexOf("\nfunction ", shell.indexOf("function TopBar(") + 1),
    );
    expect(top).not.toContain('data-tour="agent"');
    expect(top).not.toMatch(/Agente\s*<kbd/);
    const bottom = shell.slice(shell.indexOf("function BottomBar("));
    expect(bottom.match(/data-tour="agent"/g)).toHaveLength(1);
    expect(shell.match(/data-tour="agent"/g)).toHaveLength(1);
  });
});
