// specs/bucle-visible D13, S3, S7, CA9 (T19, T20) [OLI]: a strategy proposal with a change is listed and decided only by
// who may accept it. Owner and Sales Leader see every one; Deal Desk only Products (and prices); AE, SDR and other roles
// none: not in the queue, not by the server decider (accept, dismiss or postpone), not in Telegram.
import { describe, expect, it, vi } from "vitest";
import { buildStrategySuggestion, canViewStrategy } from "@/lib/strategy-suggestions";
import { decisionQueue, emptyRows, type SuggestionRow } from "@/lib/decision-queue";
import type { ToolCtx } from "@/lib/agent/tools";

vi.mock("@tanstack/react-start", () => {
  const chain: object = new Proxy(() => chain, { get: () => () => chain, apply: () => chain });
  return { createServerFn: () => chain };
});
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
const remember = vi.hoisted(() => vi.fn());
vi.mock("@/lib/memory.server", () => ({ rememberDecision: remember }));
import { decideSuggestionCore } from "@/lib/agent.functions";
import { visibleTo } from "@/lib/telegram-suggestions";

const ev = [{ table: "segments", id: "s1", label: "Segmento" }];
const segmentChange = buildStrategySuggestion({
  element: "segment",
  kind: "change",
  action_type: "strategy_change",
  cause: "review:aaaa",
  priority: 1,
  title: "Sube el win rate objetivo",
  body: "b",
  evidence: ev,
  change: { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } },
});
const productChange = buildStrategySuggestion({
  element: "product_price",
  kind: "change",
  action_type: "strategy_change",
  cause: "review:bbbb",
  priority: 1,
  title: "Describe mejor el plan",
  body: "b",
  evidence: [{ table: "products", id: "p1", label: "Producto" }],
  change: { table: "products", op: "update", id: "p1", values: { description: "Nuevo" } },
});
const priceChange = buildStrategySuggestion({
  element: "product_price",
  kind: "change",
  action_type: "strategy_change",
  cause: "price:review:cccc",
  priority: 1,
  title: "Sube el precio",
  body: "b",
  evidence: [{ table: "products", id: "p1", label: "Producto" }],
  change: { table: "products", op: "update", id: "p1", values: { price: 120 } },
});
const manual = buildStrategySuggestion({
  element: "segment",
  kind: "validate",
  action_type: "strategy_change",
  cause: "review:dddd",
  priority: 2,
  title: "Revisa el segmento",
  body: "b",
  evidence: ev,
});

const row = (s: typeof segmentChange, id: string): SuggestionRow => ({
  id,
  title: s.title,
  body: s.body,
  priority: s.priority,
  link: null,
  action: null,
  created_at: "2026-12-14T07:00:00Z",
  detector: s.detector,
  dedupe_key: s.dedupe_key,
  strategy: s.strategy,
  user_id: null,
});
const ROWS = [
  row(segmentChange, "seg"),
  row(productChange, "prod"),
  row(priceChange, "price"),
  row(manual, "manual"),
];
const seen = (roles: string[]) =>
  decisionQueue({ ...emptyRows(), suggestions: ROWS }, { userId: "u", roles }).map((i) => i.id);

describe("who sees a proposal with a change (D13, S3)", () => {
  it("Owner and Sales Leader see all of them", () => {
    expect(seen(["owner"]).sort()).toEqual(["manual", "price", "prod", "seg"]);
    expect(seen(["sales_leader"]).sort()).toEqual(["manual", "price", "prod", "seg"]);
  });
  it.each([["ae"], ["sdr"], ["marketing"], ["cs"]])(
    "%s sees none of the proposals with a change, only what it saw before",
    (role) => {
      expect(seen([role])).toEqual(["manual"]);
      for (const s of [segmentChange, productChange, priceChange])
        expect(canViewStrategy(s, [role])).toBe(false);
    },
  );
  it("Deal Desk sees only Products, prices included (T20)", () => {
    expect(seen(["deal_desk"]).sort()).toEqual(["manual", "price", "prod"]);
  });
  it("Telegram (urgent and digest) leaves them out for the same roles", () => {
    expect(visibleTo(ROWS, ["ae"]).map((r) => r.id)).toEqual(["manual"]);
    expect(visibleTo(ROWS, ["owner"]).map((r) => r.id)).toHaveLength(4);
  });
});

function db(s: Record<string, unknown>) {
  const rpc = vi.fn(async () => ({ data: "dismissed", error: null }));
  const chain: object = new Proxy(
    {},
    {
      get: (_t, p) =>
        p === "maybeSingle"
          ? async () => ({ data: s, error: null })
          : p === "then"
            ? (f: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(f)
            : () => chain,
    },
  );
  return { db: { from: () => chain, rpc } as unknown as ToolCtx["db"], rpc };
}
const ctx = (d: ToolCtx["db"], roles: string[]): ToolCtx => ({
  db: d,
  orgId: "org",
  userId: "u",
  roles,
  currency: "EUR",
});

describe("decideSuggestionCore refuses them to who may not decide (S3, T19)", () => {
  it.each(["approve", "dismiss", "snooze"] as const)(
    "an AE cannot %s a proposal with a change: its rejection never silences it",
    async (decision) => {
      const d = db({ ...row(segmentChange, "seg"), status: "pending", org_id: "org" });
      await expect(decideSuggestionCore(ctx(d.db, ["ae"]), "seg", decision)).rejects.toThrow(
        "Sugerencia no encontrada",
      );
      expect(d.rpc).not.toHaveBeenCalled();
    },
  );
  it("Deal Desk cannot decide one about a segment", async () => {
    const d = db({ ...row(segmentChange, "seg"), status: "pending", org_id: "org" });
    await expect(decideSuggestionCore(ctx(d.db, ["deal_desk"]), "seg", "dismiss")).rejects.toThrow(
      "Sugerencia no encontrada",
    );
  });
  it("the Owner can reject it", async () => {
    const d = db({ ...row(segmentChange, "seg"), status: "pending", org_id: "org" });
    await decideSuggestionCore(ctx(d.db, ["owner"]), "seg", "dismiss", { reason: "No aplica" });
    expect(d.rpc).toHaveBeenCalledWith(
      "decide_strategy_suggestion",
      expect.objectContaining({ p_decision: "dismiss", p_reason: "No aplica" }),
    );
  });
});

describe("O3: a proposal with a change leaves no shared memory", () => {
  it("rejecting it does not write what every member and the agent read", async () => {
    remember.mockClear();
    const d = db({ ...row(segmentChange, "seg"), status: "pending", org_id: "org" });
    await decideSuggestionCore(ctx(d.db, ["owner"]), "seg", "dismiss", { reason: "No aplica" });
    expect(remember).not.toHaveBeenCalled();
  });
  it("a suggestion without a change still leaves its memory, as before", async () => {
    remember.mockClear();
    const d = db({ ...row(manual, "manual"), status: "pending", org_id: "org" });
    await decideSuggestionCore(ctx(d.db, ["owner"]), "manual", "dismiss");
    expect(remember).toHaveBeenCalledTimes(1);
  });
});
