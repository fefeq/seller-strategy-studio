// specs/sugerencia-resultado (F-024): the browser writes, with a recording fake client. Fictional ids only.
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  REOPENED_TEXT,
  migrateLocalOutcomes,
  outcomeErrorText,
  recordOutcome,
  sameMark,
} from "@/lib/suggestion-outcomes-data";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

type Call = { table?: string; fn?: string; op: string; args: unknown[] };

/** A query builder that records every call and answers with `answer(call list of this query)`. */
function fakeDb(answer: (q: Call[]) => { data: unknown; error: unknown } | Error) {
  const calls: Call[][] = [];
  const builder = (first: Call) => {
    const q: Call[] = [first];
    calls.push(q);
    const proxy: object = new Proxy(
      {},
      {
        get: (_t, p) => {
          if (p === "then") {
            const r = answer(q);
            return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
              (r instanceof Error ? Promise.reject(r) : Promise.resolve(r)).then(ok, ko);
          }
          return (...args: unknown[]) => {
            q.push({ op: String(p), args });
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  const db = {
    from: (table: string) => builder({ table, op: "from", args: [table] }),
    rpc: (fn: string, args: unknown) => builder({ fn, op: "rpc", args: [args] }),
  };
  return { db: db as unknown as SupabaseClient<Database>, calls };
}

const op = (q: Call[], name: string) => q.find((c) => c.op === name);

describe("recordOutcome (S10, D12)", () => {
  it("calls only record_suggestion_outcome; NULL edited keeps what is stored", async () => {
    const { db, calls } = fakeDb(() => ({ data: { suggestion_id: id(1) }, error: null }));
    await recordOutcome(db, id(1), "replied", false);
    await recordOutcome(db, id(1), null, true);
    expect(calls.map((q) => q[0]!.fn)).toEqual([
      "record_suggestion_outcome",
      "record_suggestion_outcome",
    ]);
    expect(calls[0]![0]!.args[0]).toEqual({
      p_suggestion: id(1),
      p_outcome: "replied",
      p_edited: null,
    });
    expect(calls[1]![0]!.args[0]).toEqual({ p_suggestion: id(1), p_outcome: null, p_edited: true });
  });

  it("throws the database error", async () => {
    const { db } = fakeDb(() => ({ data: null, error: { code: "42501", message: "rls" } }));
    await expect(recordOutcome(db, id(1), "meeting", false)).rejects.toMatchObject({
      code: "42501",
    });
  });
});

describe("outcomeErrorText (E5, E6)", () => {
  it("a suggestion back in pending says so", async () => {
    const { db } = fakeDb(() => ({ data: { status: "pending" }, error: null }));
    expect(await outcomeErrorText(db, id(1), { code: "42501" })).toBe(REOPENED_TEXT);
  });
  it("otherwise the human text of the error, never the raw one", async () => {
    const { db } = fakeDb(() => ({ data: { status: "approved" }, error: null }));
    expect(await outcomeErrorText(db, id(1), new Error("Failed to fetch"))).toBe(
      "No hay conexión con el servidor. Comprueba tu conexión y vuelve a intentarlo.",
    );
    const down = fakeDb(() => new Error("Failed to fetch"));
    expect(await outcomeErrorText(down.db, id(1), new Error("Failed to fetch"))).toMatch(
      /No hay conexión/,
    );
  });
});

describe("migrateLocalOutcomes (CA2, T8–T10, O11)", () => {
  const entries = [1, 2, 3, 4, 5].map((n) => ({
    id: id(n),
    outcome: "replied" as const,
    at: "2026-12-01T10:00:00.000Z",
    edited: n === 1,
  }));

  it("uploads accepted ones one row at a time, skips what the team has, keeps undecided ones waiting (C1)", async () => {
    const { db, calls } = fakeDb((q) => {
      if (q[0]!.table === "suggestions")
        return {
          data: [
            { id: id(1), status: "approved" },
            { id: id(2), status: "resolved" },
            { id: id(3), status: "approved" },
            // Still undecided: not «fuera», tried again next time.
            { id: id(4), status: "snoozed" },
            // id(5) cannot be seen or does not exist: outside.
          ],
          error: null,
        };
      const row = op(q, "upsert")!.args[0] as { suggestion_id: string };
      // id(2) is already recorded by the team: ON CONFLICT DO NOTHING returns no row.
      return { data: row.suggestion_id === id(2) ? [] : [{ id: "r" }], error: null };
    });
    expect(await migrateLocalOutcomes(db, entries)).toEqual({
      uploaded: 2,
      outside: 1,
      failed: 0,
      waiting: 1,
      waitingIds: [id(4)],
    });
    const read = calls[0]!;
    expect(op(read, "select")!.args).toEqual(["id,status"]);
    expect(op(read, "in")!.args).toEqual(["id", entries.map((e) => e.id)]);
    const writes = calls.slice(1);
    expect(writes).toHaveLength(3);
    for (const w of writes) {
      expect(w[0]!.table).toBe("suggestion_outcomes");
      expect(op(w, "upsert")!.args[1]).toEqual({
        onConflict: "suggestion_id",
        ignoreDuplicates: true,
      });
      // Only the granted columns travel: never org_id or recorded_by (the trigger sets them).
      expect(Object.keys(op(w, "upsert")!.args[0] as object).sort()).toEqual([
        "draft_edited",
        "outcome",
        "recorded_at",
        "suggestion_id",
      ]);
    }
    expect(op(writes[0]!, "upsert")!.args[0]).toEqual({
      suggestion_id: id(1),
      outcome: "replied",
      draft_edited: true,
      recorded_at: "2026-12-01T10:00:00.000Z",
    });
  });

  it("one failing row never stops the others (T10)", async () => {
    const { db } = fakeDb((q) => {
      if (q[0]!.table === "suggestions")
        return { data: entries.map((e) => ({ id: e.id, status: "approved" })), error: null };
      const row = op(q, "upsert")!.args[0] as { suggestion_id: string };
      if (row.suggestion_id === id(2)) return new Error("Failed to fetch");
      if (row.suggestion_id === id(4)) return { data: null, error: { message: "timeout" } };
      return { data: [{ id: "r" }], error: null };
    });
    expect(await migrateLocalOutcomes(db, entries)).toEqual({
      uploaded: 3,
      outside: 0,
      failed: 2,
      waiting: 0,
      waitingIds: [],
    });
  });

  it("when the accepted ones cannot be read, nothing is tried and everything counts as failed", async () => {
    const { db, calls } = fakeDb(() => ({ data: null, error: { message: "boom" } }));
    expect(await migrateLocalOutcomes(db, entries)).toEqual({
      uploaded: 0,
      outside: 0,
      failed: 5,
      waiting: 0,
      waitingIds: [],
    });
    expect(calls).toHaveLength(1);
  });

  it("nothing to upload makes no request; an id that is not a uuid is outside", async () => {
    const { db, calls } = fakeDb(() => ({ data: [], error: null }));
    expect(await migrateLocalOutcomes(db, [])).toEqual({
      uploaded: 0,
      outside: 0,
      failed: 0,
      waiting: 0,
      waitingIds: [],
    });
    expect(calls).toHaveLength(0);
    expect(
      await migrateLocalOutcomes(db, [
        { id: "demo-1", outcome: "meeting", at: "x", edited: false },
      ]),
    ).toEqual({ uploaded: 0, outside: 1, failed: 0, waiting: 0, waitingIds: [] });
  });
});

describe("sameMark (review C4)", () => {
  const row = (o: string | null, by = "me", at = "2026-12-10T10:00:00Z") => ({
    suggestion_id: id(1),
    outcome: o,
    draft_edited: false,
    recorded_by: by,
    recorded_at: at,
  });
  it("same outcome, author and time; the same instant written differently still matches", () => {
    expect(sameMark(row("replied"), row("replied", "me", "2026-12-10T10:00:00.000+00:00"))).toBe(
      true,
    );
    expect(sameMark(row("replied"), row("replied", "ana"))).toBe(false);
    expect(sameMark(row("replied"), row("replied", "me", "2026-12-10T10:00:01Z"))).toBe(false);
    expect(sameMark(row("replied"), row("objection"))).toBe(false);
    expect(sameMark(row("replied"), null)).toBe(false);
  });
});
