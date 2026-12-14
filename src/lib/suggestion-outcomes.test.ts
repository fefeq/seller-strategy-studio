// specs/sugerencia-resultado (F-024): the pure rules of «¿Cómo salió?», the local migration and the Métricas panel.
// Fictional ids and names only.
import { describe, expect, it } from "vitest";
import {
  OUTCOME_WINDOW_DAYS,
  approvedAt,
  checkList,
  countsView,
  daysAgo,
  isAccepted,
  migrationMarkKey,
  migrationNotice,
  outcomeMeta,
  parseMark,
  planLocalMigration,
  serializeMark,
  toOutcome,
} from "@/lib/suggestion-outcomes";
import type { OutcomeLog } from "@/lib/daily-queue";

const NOW = new Date("2026-12-14T12:00:00Z");
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const sug = (id: string, extra: Partial<Parameters<typeof checkList>[0][number]> = {}) => ({
  id,
  title: `Sugerencia ${id}`,
  status: "approved",
  user_id: "me",
  link: null,
  strategy: null,
  detector: "meddpicc_gaps",
  dedupe_key: `m:${id}`,
  created_at: day(20),
  updated_at: day(3),
  ...extra,
});

describe("accepted and outcome values", () => {
  it("accepted = approved or resolved (S9)", () => {
    expect(["approved", "resolved"].map(isAccepted)).toEqual([true, true]);
    expect(["pending", "snoozed", "dismissed", ""].map(isAccepted)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
  it("reads only the four outcomes; anything else is no outcome", () => {
    expect(toOutcome("meeting")).toBe("meeting");
    expect(toOutcome(null)).toBeNull();
    expect(toOutcome("won")).toBeNull();
  });
});

describe("«¿Cómo salió?» list (D8, D9, D13)", () => {
  it("approval date is updated_at, else created_at (D13)", () => {
    expect(approvedAt({ updated_at: day(2), created_at: day(9) })).toBe(day(2));
    expect(approvedAt({ updated_at: null, created_at: day(9) })).toBe(day(9));
  });

  it("only my approved or unassigned ones of the last 30 days; resolved never (D8)", () => {
    const rows = [
      sug("a"),
      sug("b", { user_id: null }),
      sug("c", { user_id: "other" }),
      sug("d", { status: "resolved" }),
      sug("e", { status: "pending" }),
      sug("f", { updated_at: day(OUTCOME_WINDOW_DAYS + 1) }),
      sug("g", { updated_at: day(OUTCOME_WINDOW_DAYS - 1) }),
    ];
    expect(checkList(rows, [], { userId: "me", now: NOW }).map((r) => r.id)).toEqual([
      "a",
      "b",
      "g",
    ]);
  });

  it("unmarked first, then marked; newest approval first inside each group", () => {
    const rows = [
      sug("old", { updated_at: day(10) }),
      sug("new", { updated_at: day(1) }),
      sug("done", { updated_at: day(0) }),
      sug("undone", { updated_at: day(5) }),
    ];
    const outcomes = [
      {
        suggestion_id: "done",
        outcome: "replied",
        draft_edited: true,
        recorded_by: "ana",
        recorded_at: day(0),
      },
      // Undone = outcome NULL: the row stays in the base but counts as unmarked.
      {
        suggestion_id: "undone",
        outcome: null,
        draft_edited: false,
        recorded_by: "me",
        recorded_at: day(4),
      },
    ];
    const list = checkList(rows, outcomes, { userId: "me", now: NOW });
    expect(list.map((r) => [r.id, r.outcome])).toEqual([
      ["new", null],
      ["undone", null],
      ["old", null],
      ["done", "replied"],
    ]);
    expect(list[3]).toMatchObject({ draftEdited: true, recordedBy: "ana" });
  });
});

describe("meta line", () => {
  it("days ago", () => {
    expect(daysAgo(day(0), NOW)).toBe("hoy");
    expect(daysAgo(day(1), NOW)).toBe("hace\u00a01\u00a0d");
    expect(daysAgo(day(3), NOW)).toBe("hace\u00a03\u00a0d");
    expect(daysAgo(new Date(NOW.getTime() + 60_000).toISOString(), NOW)).toBe("hoy");
  });

  it("account · done · edited · who marked it, only when someone else did (E7)", () => {
    const nameOf = (id: string) => (id === "ana" ? "Ana" : "Sin nombre");
    expect(
      outcomeMeta(
        {
          where: "Acme",
          approvedAt: day(3),
          outcome: "replied",
          draftEdited: true,
          recordedBy: "ana",
          recordedAt: day(2),
        },
        { userId: "me", nameOf, now: NOW },
      ),
    ).toBe(
      "Acme · Hecha\u00a0hace\u00a03\u00a0d · Con borrador editado · Marcó\u00a0Ana · hace\u00a02\u00a0d",
    );
    expect(
      outcomeMeta(
        {
          where: null,
          approvedAt: day(0),
          outcome: "replied",
          draftEdited: false,
          recordedBy: "me",
          recordedAt: day(0),
        },
        { userId: "me", nameOf, now: NOW },
      ),
    ).toBe("Hecha\u00a0hoy");
    // An undone outcome says nothing about who marked it.
    expect(
      outcomeMeta(
        {
          where: null,
          approvedAt: day(1),
          outcome: null,
          draftEdited: false,
          recordedBy: "ana",
          recordedAt: day(1),
        },
        { userId: "me", nameOf, now: NOW },
      ),
    ).toBe("Hecha\u00a0hace\u00a01\u00a0d");
  });
});

describe("meta never repeats the title as the account (V7)", () => {
  it("a record name already inside the title is left out", () => {
    const base = {
      approvedAt: day(2),
      outcome: null,
      draftEdited: false,
      recordedBy: null,
      recordedAt: null,
    };
    const ctx = { userId: "me", nameOf: () => "", now: NOW };
    expect(
      outcomeMeta(
        { ...base, title: "Llamar a Laura en Logística Andina", where: "Logística Andina" },
        ctx,
      ),
    ).toBe("Hecha\u00a0hace\u00a02\u00a0d");
    expect(outcomeMeta({ ...base, title: "Llamar a Laura", where: "Logística Andina" }, ctx)).toBe(
      "Logística Andina · Hecha\u00a0hace\u00a02\u00a0d",
    );
  });
});

describe("local migration (D3, D11, CA2)", () => {
  const log: OutcomeLog = {
    a: { outcome: "replied", at: day(10), edited: true },
    b: { outcome: "meeting", at: day(5), edited: false },
    c: { outcome: "no_reply", at: day(1), edited: false },
  };

  const mark = (at: string | null, pending: string[] = []) => ({ at, pending });

  it("mark key is per company and person", () => {
    expect(migrationMarkKey("o1", "u1")).toBe("nokko-outcomes-migrated:o1:u1");
  });

  it("parses the mark as a date; anything else is no mark", () => {
    // The first version stored only the date; it still reads.
    expect(parseMark(day(2))).toEqual({ at: day(2), pending: [] });
    expect(parseMark(JSON.stringify({ at: day(2), pending: ["a", 3] }))).toEqual({
      at: day(2),
      pending: ["a"],
    });
    expect(parseMark("true")).toEqual({ at: null, pending: [] });
    expect(parseMark(null)).toEqual({ at: null, pending: [] });
    expect(JSON.parse(serializeMark({ at: day(2), pending: ["a"] }))).toEqual({
      at: day(2),
      pending: ["a"],
    });
  });

  it("without a mark every entry goes; with one, only what came after it", () => {
    expect(planLocalMigration(log, mark(null)).map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(planLocalMigration(log, mark(day(6))).map((e) => e.id)).toEqual(["b", "c"]);
    expect(planLocalMigration(log, mark(day(0)))).toEqual([]);
    // C1: one still undecided at the last run goes again, whatever its date, until it is decided.
    expect(planLocalMigration(log, mark(day(0), ["a"])).map((e) => e.id)).toEqual(["a"]);
    expect(planLocalMigration(log, mark(day(6)))[0]).toEqual({
      id: "b",
      outcome: "meeting",
      at: day(5),
      edited: false,
    });
  });

  it("an entry dated in the future still goes (the database clamps it to now)", () => {
    const future = new Date(NOW.getTime() + 86_400_000).toISOString();
    expect(
      planLocalMigration({ x: { outcome: "replied", at: future, edited: false } }, mark(day(0))),
    ).toHaveLength(1);
  });

  it("the notice, in the person's words; already recorded is never «fuera» (U6)", () => {
    expect(migrationNotice({ uploaded: 0, outside: 0, failed: 0 })).toBeNull();
    // Undecided ones are not «fuera»: they wait quietly for the next run (C1).
    expect(migrationNotice({ uploaded: 0, outside: 0, failed: 0, waiting: 3 })).toBeNull();
    expect(migrationNotice({ uploaded: 2, outside: 0, failed: 0, waiting: 3 })!.lines).toEqual([]);
    expect(migrationNotice({ uploaded: 4, outside: 2, failed: 0 })).toEqual({
      title: "Subimos 4 resultados que tenías sólo en este navegador. Ahora los ve tu equipo.",
      lines: ["2 quedaron fuera porque esas sugerencias no se aceptaron."],
    });
    expect(migrationNotice({ uploaded: 1, outside: 1, failed: 0 })).toEqual({
      title: "Subimos 1 resultado que tenías sólo en este navegador. Ahora lo ve tu equipo.",
      lines: ["1 quedó fuera porque esa sugerencia no se aceptó."],
    });
    expect(migrationNotice({ uploaded: 3, outside: 0, failed: 2 })).toEqual({
      title: "Subimos 3 resultados que tenías sólo en este navegador. Ahora los ve tu equipo.",
      lines: ["No pudimos subir 2; lo intentamos de nuevo la próxima vez que abras Sugerencias."],
    });
    expect(migrationNotice({ uploaded: 0, outside: 0, failed: 1 })).toEqual({
      title: "No pudimos subir 1; lo intentamos de nuevo la próxima vez que abras Sugerencias.",
      lines: [],
    });
  });
});

describe("Métricas counts (D4, D10)", () => {
  it("four rows in a fixed order, accepted only; reopened apart; never a percentage", () => {
    const v = countsView([
      { outcome: "replied", accepted: true, n: 5 },
      { outcome: "meeting", accepted: true, n: 3 },
      { outcome: "replied", accepted: false, n: 2 },
      { outcome: "no_reply", accepted: true, n: 10 },
      { outcome: "bogus", accepted: true, n: 99 },
    ]);
    expect(v.rows.map((r) => [r.id, r.n])).toEqual([
      ["meeting", 3],
      ["replied", 5],
      ["objection", 0],
      ["no_reply", 10],
    ]);
    expect(v.total).toBe(18);
    expect(v.reopened).toBe(2);
  });

  it("nothing marked = total 0, so the panel shows its empty line, never zeros", () => {
    expect(countsView([])).toMatchObject({ total: 0, reopened: 0 });
  });
});
