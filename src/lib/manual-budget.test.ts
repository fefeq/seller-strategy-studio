import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

// D10: a limit of 0 or a failed read of the spend pauses what runs on its own, never what a person asks for
// (onboarding reading, strategic review). A limit above 0 already reached keeps stopping both, as before.
const h = vi.hoisted(() => ({ budget: {} as Record<string, unknown> }));
vi.mock("@/lib/orchestrator/runner", () => ({
  monthBudget: async () => h.budget,
  logUsage: async () => {},
}));

import { runOnboardingRead } from "@/lib/onboarding.server";
import { runReview } from "@/lib/strategy-review-core";

const zero = { limit: 0, spent: 0, counted: 0, paused: true, readFailed: false };
const unreadable = { limit: null, spent: 0, counted: 0, paused: true, readFailed: true };
// Reached with estimates alone: nothing measured, 10 € counted for the limit (D3).
const reached = { limit: 10, spent: 0, counted: 10, paused: true, readFailed: false };

const read = () =>
  runOnboardingRead(
    { db: fakeDb().db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" } as never,
    { url: "example.invalid" } as never,
    async () => {
      throw new Error("LEYENDO");
    },
  );

const review = ({ limit, counted }: { limit: number | null; counted: number }) => {
  const ask = vi.fn(async () => JSON.stringify({ suggestions: [] }));
  return runReview({
    sources: [{ table: "deals", id: "d1", label: "Deal", facts: { etapa: "lost" } }],
    mode: "normal",
    depth: "low",
    last: null,
    budget: { limit, spent: counted },
    ask,
  }).then((r) => ({ ...r, asked: ask.mock.calls.length }));
};

describe("what a person asks for", () => {
  for (const [name, budget] of [
    ["a limit of 0", zero],
    ["a failed read of the spend", unreadable],
  ] as const) {
    it(`${name} does not stop the onboarding reading`, async () => {
      h.budget = budget;
      await expect(read()).rejects.toThrow("LEYENDO");
    });
    it(`${name} does not stop the strategic review, and claims no percentage`, async () => {
      expect(await review(budget)).toMatchObject({ asked: 1, notice: null });
    });
  }

  it("a limit above 0 already reached still stops both", async () => {
    h.budget = reached;
    await expect(read()).rejects.toThrow("límite mensual");
    expect(await review(reached)).toMatchObject({ status: "budget", asked: 0 });
  });
});
