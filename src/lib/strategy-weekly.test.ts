// specs/bucle-visible D8, D10, D14, D15, S6, S11, CA7 (T15, T16): what the Monday report adds for Owner and Sales Leader.
import { describe, expect, it } from "vitest";
import {
  inboxLink,
  leaderBlock,
  reviewStatusText,
  telegramBlock,
  weekDeltas,
  type WeekProposal,
} from "@/lib/strategy-weekly";

const NOW = new Date("2026-12-14T07:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const SEGS = [
  { id: "s1", name: "Mid-market" },
  { id: "s2", name: "Enterprise" },
];

describe("weekDeltas (D8: only figures that can be computed)", () => {
  it("compares new deals per segment and new leads with the week before", () => {
    const deals = [
      { segment_id: "s1", created_at: daysAgo(1) },
      { segment_id: "s1", created_at: daysAgo(2) },
      { segment_id: "s1", created_at: daysAgo(3) },
      { segment_id: "s1", created_at: daysAgo(9) },
      { segment_id: "s2", created_at: daysAgo(20) },
    ];
    const leads = [
      { created_at: daysAgo(1) },
      { created_at: daysAgo(8) },
      { created_at: daysAgo(9) },
    ];
    expect(weekDeltas({ deals, leads, segments: SEGS, now: NOW })).toEqual([
      "Mid-market: 3 deals nuevos (+2 vs. la semana pasada)",
      "Leads nuevos: 1 (−1 vs. la semana pasada)",
    ]);
  });
  it("the first week has no comparison: «sin dato», never an invented one (T16)", () => {
    const deals = [{ segment_id: "s1", created_at: daysAgo(1) }];
    expect(weekDeltas({ deals, leads: [], segments: SEGS, now: NOW })).toEqual([
      "Mid-market: 1 deal nuevo (vs. la semana pasada: sin dato)",
    ]);
  });
  it("never speaks of replies and stays within 3 lines", () => {
    const deals = ["s1", "s2", "s3", "s4"].flatMap((s) => [
      { segment_id: s, created_at: daysAgo(1) },
      { segment_id: s, created_at: daysAgo(30) },
    ]);
    const lines = weekDeltas({
      deals,
      leads: [{ created_at: daysAgo(1) }],
      segments: SEGS,
      now: NOW,
    });
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines.join(" ")).not.toMatch(/respuesta/i);
  });
  it("with nothing this week nor the one before there is nothing to say", () => {
    expect(weekDeltas({ deals: [], leads: [], segments: SEGS, now: NOW })).toEqual([]);
  });
});

const P = (over: Partial<WeekProposal> = {}): WeekProposal => ({
  id: "sug1",
  title: "Sube el win rate objetivo de Mid-market",
  change: { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } },
  before: { win_rate_target: 25 },
  ...over,
});

describe("leaderBlock (D8, D14, CA7)", () => {
  it("in order: what you changed, what happened, what we propose with a link to decide (T15)", () => {
    const text = leaderBlock({
      status: "fresh",
      happened: ["Mid-market: 3 deals nuevos (+2 vs. la semana pasada)"],
      proposals: [P()],
      changes: [{ table: "icp_profiles", applied_at: "2026-12-08T10:00:00Z" }],
      appUrl: "https://app.test",
    });
    const order = ["Cambiaste tu ICP el 8 dic", "Esto pasó", "Proponemos", "Decidir en Nokko"].map(
      (t) => text.indexOf(t),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).toContain("Win rate objetivo: 25 → 30");
    expect(text).toContain("https://app.test/inbox?item=s%3Asug1");
    expect(text).not.toContain("win_rate_target");
    expect(text).not.toMatch(/respuesta/i);
  });
  it("a create reads «No existe» before", () => {
    const text = leaderBlock({
      status: "fresh",
      happened: [],
      proposals: [
        P({
          change: { table: "icp_profiles", op: "create", values: { name: "Fintech" } },
          before: {},
        }),
      ],
      changes: [],
      appUrl: "https://app.test",
    });
    expect(text).toContain("Nombre del ICP: No existe → Fintech");
  });
  it("without proposals it says why: cap, unreadable spend, nothing new, not run (CA2, T2, T3)", () => {
    const say = (status: Parameters<typeof leaderBlock>[0]["status"]) =>
      leaderBlock({ status, happened: [], proposals: [], changes: [], appUrl: "https://app.test" });
    expect(say("paused_cap")).toContain(
      "La revisión de estrategia espera: se llegó al tope de IA.",
    );
    expect(say("paused_unread")).toContain("no pude leer el gasto de IA");
    expect(say("reused")).toContain(
      "Sin datos nuevos desde la última revisión: nada que proponer.",
    );
    expect(say("not_run")).toContain("La revisión de estrategia no corrió esta semana.");
    expect(say("fresh")).toContain("La revisión del lunes no propone cambios esta semana.");
  });
  it("with nothing to say and no status there is no block", () => {
    expect(
      leaderBlock({ status: null, happened: [], proposals: [], changes: [], appUrl: "x" }),
    ).toBe("");
  });
});

describe("telegramBlock (D15: only links, never decides)", () => {
  it("one proposal and «y N más», with the link", () => {
    const text = telegramBlock({
      status: "fresh",
      happened: [],
      proposals: [P(), P({ id: "b", title: "Otra" }), P({ id: "c", title: "Otra más" })],
      changes: [],
      appUrl: "https://app.test",
    });
    expect(text).toContain("Proponemos: Sube el win rate objetivo de Mid-market");
    expect(text).toContain("y 2 más");
    expect(text).toContain("https://app.test/inbox?item=s%3Asug1");
    expect(text).not.toContain("Otra más");
  });
});

describe("reviewStatusText and inboxLink", () => {
  it("the same words in Inicio, mail and Telegram", () => {
    expect(reviewStatusText("paused_cap")).toBe(
      "La revisión de estrategia espera: se llegó al tope de IA.",
    );
    expect(reviewStatusText("fresh")).toBeNull();
    expect(inboxLink("s:abc")).toBe("/inbox?item=s%3Aabc");
  });
});
