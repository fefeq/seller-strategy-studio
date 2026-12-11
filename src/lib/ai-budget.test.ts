// tope-ia-usd CA4, CA5, CA6 and D8: the monthly AI cap in USD and its brake.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";
import { errorText } from "@/lib/errors";
import { monthBudget } from "@/lib/orchestrator/runner";
import {
  AI_PAUSED_CAP,
  AI_PAUSED_UNREAD,
  AiPausedError,
  aiBudgetState,
  aiPaused,
  assertAiAllowed,
  monthAiBudget,
} from "./ai-budget";

const now = new Date().toISOString();
const base = { org_id: "o1", created_at: now };
const ai = (id: string, cost: number | null, extra: object = {}) => ({
  ...base,
  id,
  service: "ai",
  trigger: "automatic",
  currency: "USD",
  cost,
  cost_kind: cost === null ? "unknown" : "measured",
  ...extra,
});
const limit = (usd: number | null) => [
  { org_id: "o1", monthly_limit: 100, ai_monthly_limit_usd: usd },
];
const ctx = (seed: Record<string, Record<string, unknown>[]>, fail?: Fail) => {
  const f = fakeDb(seed, fail ? { fail } : {});
  return { ...f, c: { db: f.db, orgId: "o1" } };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("aiBudgetState (CA4)", () => {
  it("no cap: no warning and no pause", () => {
    expect(aiBudgetState(1000, null)).toMatchObject({ warn: false, paused: false });
  });
  it("warns from 80 % and pauses from 100 %; 0 pauses", () => {
    expect(aiBudgetState(7.9, 10)).toMatchObject({ warn: false, paused: false });
    expect(aiBudgetState(8, 10)).toMatchObject({ warn: true, paused: false });
    expect(aiBudgetState(10, 10)).toMatchObject({ warn: true, paused: true });
    expect(aiBudgetState(0, 0)).toMatchObject({ paused: true });
  });
});

describe("monthAiBudget", () => {
  it("adds measured USD of the ledger, inbox receipts and custom play AI; unknown never as 0", async () => {
    const { c } = ctx({
      org_budgets: limit(10),
      integration_usage: [
        ai("a", 1),
        ai("b", null),
        // Autopilot rows written before this change name the provider.
        ai("c", 0.5, { service: "openrouter" }),
        // Not AI: a provider billed in USD, and EUR spend.
        ai("d", null, { service: "apify" }),
        { ...base, id: "e", service: "apollo", currency: "EUR", cost: 9, cost_kind: "measured" },
      ],
      inbox_reply_receipts: [
        { ...base, id: "r1", cost_usd: 2 },
        { ...base, id: "r2", cost_usd: null },
      ],
      custom_play_costs: [
        { ...base, id: "p1", cost_kind: "ai_measured", amount: 3, currency: "USD", provider: "m" },
        { ...base, id: "p2", cost_kind: "ai_sin_dato", amount: 0, currency: "USD", provider: "m" },
        // Placeholder saved with a proposal: no call of its own (the chat turn already counted it).
        {
          ...base,
          id: "p3",
          cost_kind: "ai_sin_dato",
          amount: 0,
          currency: null,
          provider: "ai:sin_dato",
        },
        {
          ...base,
          id: "p4",
          cost_kind: "provider_estimated",
          amount: 7,
          currency: "EUR",
          provider: "apollo",
        },
      ],
    });
    const b = await monthAiBudget(c);
    expect(b).toMatchObject({
      spent: 6.5,
      limit: 10,
      unknown: 3,
      complete: false,
      readFailed: false,
      warn: false,
      paused: false,
    });
  });

  it("adds every inbox receipt past 1000", async () => {
    const { c } = ctx({
      org_budgets: limit(100),
      inbox_reply_receipts: Array.from({ length: 1500 }, (_, i) => ({
        ...base,
        id: `r${String(i).padStart(5, "0")}`,
        cost_usd: 0.01,
      })),
    });
    expect((await monthAiBudget(c)).spent).toBeCloseTo(15, 6);
  });

  it("adds every row past 1000", async () => {
    const { c } = ctx({
      org_budgets: limit(10),
      integration_usage: Array.from({ length: 2345 }, (_, i) =>
        ai(`u${String(i).padStart(5, "0")}`, 0.001),
      ),
    });
    expect((await monthAiBudget(c)).spent).toBeCloseTo(2.345, 6);
  });

  for (const table of [
    "org_budgets",
    "integration_usage",
    "inbox_reply_receipts",
    "custom_play_costs",
  ])
    it(`a failed read of ${table} pauses automatic AI`, async () => {
      const { c } = ctx({ org_budgets: limit(10) }, (o) =>
        o.table === table ? { message: "boom" } : null,
      );
      expect(await monthAiBudget(c)).toMatchObject({ readFailed: true, paused: true });
      expect(await aiPaused(c)).toBe("unread");
    });
});

describe("the brake (D4, D7)", () => {
  const over = {
    org_budgets: limit(1),
    integration_usage: [ai("a", 1.2)],
  };

  it("stops only automatic work, with what happened and what to do", async () => {
    const { c } = ctx(over);
    await expect(assertAiAllowed({ ...c, trigger: "automatic" })).rejects.toThrow(AiPausedError);
    await expect(assertAiAllowed({ ...c, trigger: "automatic" })).rejects.toThrow(AI_PAUSED_CAP);
    await expect(assertAiAllowed({ ...c, trigger: "manual" })).resolves.toBeUndefined();
    expect(errorText(new AiPausedError("cap"))).toBe(AI_PAUSED_CAP);
    expect(errorText(new AiPausedError("unread"))).toBe(AI_PAUSED_UNREAD);
  });

  it("without a cap nothing stops and no spend is read", async () => {
    const { c, log } = ctx({ org_budgets: limit(null), integration_usage: [ai("a", 99)] });
    await expect(assertAiAllowed({ ...c, trigger: "automatic" })).resolves.toBeUndefined();
    expect(log.map((o) => o.table)).toEqual(["org_budgets"]);
  });

  it("automatic work with no company to read is paused", async () => {
    const { c } = ctx(over);
    await expect(assertAiAllowed({ db: c.db, orgId: "", trigger: "automatic" })).rejects.toThrow(
      AiPausedError,
    );
  });
});

describe("the EUR limit stays as it was (CA6)", () => {
  it("AI charges, inbox receipts included, do not enter the integrations month", async () => {
    const { c } = ctx({
      org_budgets: limit(1),
      integration_usage: [ai("a", 5), ai("b", null), ai("c", 1, { service: "gemini" })],
      inbox_reply_receipts: [
        { ...base, id: "r1", cost_usd: 2 },
        { ...base, id: "r2", cost_usd: null },
      ],
    });
    const b = await monthBudget({ ...c, userId: "u1", roles: [], currency: "EUR" });
    expect(b).toMatchObject({
      spent: 0,
      unknown: 0,
      complete: true,
      otherCurrencies: {},
      paused: false,
    });
    expect(b.rows).toEqual([]);
  });
});
