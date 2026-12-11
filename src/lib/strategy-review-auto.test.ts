// specs/bucle-visible D1, D3, S4, CA1–CA3, CA10 (T1, T2, T3a, T4, T24): the Monday review runs alone, as automatic AI.
import { beforeEach, describe, expect, it, vi } from "vitest";

const sync = vi.fn(async () => {});
vi.mock("@/lib/strategy-core", () => ({
  syncStrategySuggestions: (...a: unknown[]) => sync(...(a as [])),
}));
const trusted = { name: "trusted-db" };
vi.mock("@/lib/suggestions-writer.server", () => ({
  trustedSuggestionsDb: async () => trusted,
}));
const paused = vi.fn(async (): Promise<"cap" | "unread" | null> => null);
vi.mock("@/lib/ai-budget", () => ({
  aiPaused: () => paused(),
  assertAiAllowed: async () => {},
}));
const sources = vi.fn(async () => [
  { table: "segments", id: "s1", label: "Segmento Mid", facts: { win_rate_objetivo: 25 } },
  { table: "deals", id: "d1", label: "Deal", facts: { etapa: "won" } },
]);
vi.mock("@/lib/strategy-review-load", () => ({
  loadReviewSources: () => sources(),
  loadCurrentValues: async () => new Map([["segments:s1", { win_rate_target: 25 }]]),
}));
import { executeAutomaticReview } from "@/lib/strategy-review-db";
import { ask as gatewayAsk } from "@/lib/ai-gateway";

const PROMPT_MARK = "Eres un revisor estratégico";
const answer = JSON.stringify({
  suggestions: [
    {
      element: "segment",
      kind: "change",
      action_type: "strategy_change",
      priority: 2,
      title: "Sube el win rate objetivo",
      body: "Tres de cuatro ganados.",
      evidence_refs: ["R1", "R2"],
      invalidates_if: "Si baja.",
      missing: [],
      happened: ["Mid: 3 ganados de 4"],
      if_accepted: "El objetivo pasa a 30.",
      change: {
        target_ref: "R1",
        table: "segments",
        op: "update",
        fields: [{ key: "win_rate_target", value: "30" }],
      },
    },
  ],
});

function gateway(text: string | Error) {
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubEnv("GEMINI_API_KEY", "synthetic-not-a-secret");
  const fetch = vi.fn(async () =>
    text instanceof Error
      ? Response.json({ error: { message: `${PROMPT_MARK} secreto` } }, { status: 400 })
      : Response.json({ candidates: [{ content: { parts: [{ text }] } }] }, { status: 200 }),
  );
  vi.stubGlobal("fetch", fetch);
  return { ask: vi.fn(gatewayAsk), fetch };
}

type Chain = Record<string, (...a: never[]) => unknown>;
function fakeDb() {
  const inserted: Record<string, Record<string, unknown>[]> = {};
  const builder = (t: string): Chain => {
    const b: Chain = {
      select: () => b,
      eq: () => b,
      order: () => b,
      limit: () => b,
      like: () => b,
      maybeSingle: async () => {
        const last = inserted.strategy_reviews?.at(-1);
        return {
          data:
            t === "strategy_reviews" && last
              ? { id: "r1", created_at: "2026-12-14T06:00:00Z", ...last }
              : null,
        };
      },
      insert: async (row: Record<string, unknown>) => {
        (inserted[t] ??= []).push(...[row].flat());
        return { error: null };
      },
      then: (res: (v: unknown) => unknown) => res({ data: [] }),
    };
    return b;
  };
  return { db: { from: builder } as never, inserted };
}
const MONDAY = new Date("2026-12-14T07:00:00Z");

beforeEach(() => {
  sync.mockClear();
  paused.mockReset();
  paused.mockResolvedValue(null);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("executeAutomaticReview", () => {
  it("runs as automatic AI with no person: created_by null, usage user null and trigger automatic (CA1, S4)", async () => {
    const { db, inserted } = fakeDb();
    const g = gateway(answer);
    const out = await executeAutomaticReview(db, "o1", MONDAY, g.ask);
    expect(out.status).toBe("fresh");
    expect(out.created).toBe(1);
    expect(inserted.strategy_reviews![0]).toMatchObject({ created_by: null, org_id: "o1" });
    expect(inserted.integration_usage![0]).toMatchObject({
      need: "strategy_review",
      trigger: "automatic",
      user_id: null,
      service: "ai",
    });
    // ADR-001: written with the trusted client; the change travels with the suggestion (D4).
    expect(sync).toHaveBeenCalledWith(trusted, "o1", expect.any(Array), MONDAY);
    const [found] = (
      sync.mock.calls[0] as unknown as [unknown, unknown, { strategy: { change?: unknown } }[]]
    )[2];
    expect(found!.strategy.change).toEqual({
      table: "segments",
      op: "update",
      id: "s1",
      values: { win_rate_target: 30 },
    });
  });
  it.each([
    ["cap", "paused_cap"],
    ["unread", "paused_unread"],
  ] as const)(
    "with the AI cap %s it never calls the provider (CA2, S4)",
    async (reason, status) => {
      paused.mockResolvedValue(reason);
      const { db, inserted } = fakeDb();
      const g = gateway(answer);
      const out = await executeAutomaticReview(db, "o1", MONDAY, g.ask);
      expect(out.status).toBe(status);
      expect(g.ask).not.toHaveBeenCalled();
      expect(g.fetch).not.toHaveBeenCalled();
      expect(inserted).toEqual({});
    },
  );
  it("with the same input as the last review it does not call the model again (CA3, T4)", async () => {
    const { db } = fakeDb();
    const g = gateway(answer);
    await executeAutomaticReview(db, "o1", MONDAY, g.ask);
    const again = await executeAutomaticReview(db, "o1", MONDAY, g.ask);
    expect(again.status).toBe("reused");
    expect(g.fetch).toHaveBeenCalledTimes(1);
  });
  it("without data it does not call the model", async () => {
    sources.mockResolvedValueOnce([]);
    const { db } = fakeDb();
    const g = gateway(answer);
    expect((await executeAutomaticReview(db, "o1", MONDAY, g.ask)).status).toBe("no_data");
    expect(g.fetch).not.toHaveBeenCalled();
  });
  it("keeps only counters and cost: no prompt, answer or provider error in usage (CA10, T24)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const ok = fakeDb();
    await executeAutomaticReview(ok.db, "o1", MONDAY, gateway(answer).ask);
    const bad = fakeDb();
    const out = await executeAutomaticReview(bad.db, "o1", MONDAY, gateway(new Error("x")).ask);
    expect(out.status).toBe("error");
    for (const row of [
      ...ok.inserted.integration_usage!,
      ...(bad.inserted.integration_usage ?? []),
    ]) {
      const text = JSON.stringify(row);
      expect(text).not.toContain(PROMPT_MARK);
      expect(text).not.toContain("win rate");
      expect(text).not.toContain("secreto");
    }
    vi.restoreAllMocks();
  });
  it("R1: an answer that cannot be read is «invalid», not a provider failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = fakeDb();
    const out = await executeAutomaticReview(db, "o1", MONDAY, gateway("esto no es json").ask);
    expect(out.status).toBe("invalid");
    vi.restoreAllMocks();
  });
  it("R5: if writing the suggestions fails, the review is not kept as reusable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    sync.mockRejectedValueOnce(new Error("write failed"));
    const { db, inserted } = fakeDb();
    const g = gateway(answer);
    const out = await executeAutomaticReview(db, "o1", MONDAY, g.ask);
    expect(out.status).toBe("error");
    expect(inserted.strategy_reviews ?? []).toHaveLength(0);
    const again = await executeAutomaticReview(db, "o1", MONDAY, g.ask);
    expect(again.status).toBe("fresh");
    expect(g.fetch).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
