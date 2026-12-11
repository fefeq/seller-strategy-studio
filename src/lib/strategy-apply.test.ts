// specs/bucle-visible D5, S10, CA5 (T8, T9, T10, T11, T19) [OLI]: «Aplicar» on a proposal with a change accepts it, creates
// the change and applies it in one server action, with the session of who decides (ADR-001). Deciders are injected.
import { describe, expect, it, vi } from "vitest";
import { applySuggestionCore, type ApplyDeps } from "@/lib/strategy-apply";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";
import { fakeDb } from "@/test/fake-db";

const NOW = new Date("2026-12-14T16:34:00Z");
const s = buildStrategySuggestion({
  element: "segment",
  kind: "change",
  action_type: "strategy_change",
  cause: "review:aaaa",
  priority: 2,
  title: "Sube el win rate objetivo",
  body: "b",
  evidence: [{ table: "segments", id: "s1", label: "Segmento" }],
  change: { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } },
});
const row = (over: Record<string, unknown> = {}) => ({
  id: "sug-1",
  org_id: "org",
  detector: s.detector,
  dedupe_key: s.dedupe_key,
  strategy: s.strategy,
  status: "pending",
  user_id: null,
  title: s.title,
  ...over,
});

function setup(
  over: { sug?: Record<string, unknown>; changes?: Record<string, unknown>[] } = {},
  apply: ApplyDeps["apply"] = async () => ({ ok: true, message: "Aplicado" }),
) {
  const w = fakeDb({
    suggestions: [row(over.sug)],
    strategy_changes: over.changes ?? [],
  });
  const deps: ApplyDeps = {
    decide: vi.fn(async () => {
      w.tables.suggestions![0]!.status = "approved";
      return { status: "approved", message: "Aceptada" };
    }),
    propose: vi.fn(async () => {
      const found = w.tables.strategy_changes!.find((c) => c.suggestion_id === "sug-1");
      if (found) return found.id as string;
      w.tables.strategy_changes!.push({
        id: "chg-1",
        org_id: "org",
        suggestion_id: "sug-1",
        status: "pending",
        undo_until: null,
      });
      return "chg-1";
    }),
    apply: vi.fn(async (_ctx, id, o) => {
      const r = await apply(_ctx, id, o);
      if (r.ok) {
        const c = w.tables.strategy_changes!.find((x) => x.id === id)!;
        c.status = "applied";
        c.undo_until = "2026-12-15T16:34:00.000Z";
      }
      return r;
    }),
  };
  const ctx = (roles = ["owner"]) => ({
    db: w.db,
    orgId: "org",
    userId: "u-owner",
    roles,
    currency: "EUR",
  });
  return { w, deps, ctx };
}

describe("applySuggestionCore", () => {
  it("one click: accepted, change created and applied with the session, with the undo limit (T8)", async () => {
    const { deps, ctx } = setup();
    const c = ctx();
    const r = await applySuggestionCore(c, "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: true, changeId: "chg-1", undoUntil: "2026-12-15T16:34:00.000Z" });
    expect(deps.decide).toHaveBeenCalledWith(c, "sug-1", "approve", {});
    // The same context (the person's session client), never a privileged one.
    expect(vi.mocked(deps.apply).mock.calls[0]![0]).toBe(c);
  });
  it("if applying fails, the change stays pending and the answer says so (T9)", async () => {
    const { deps, ctx, w } = setup({}, async () => ({
      ok: false,
      code: "write",
      message: "No pude aplicar el cambio; no se ha modificado nada.",
    }));
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: false, code: "write", changeId: "chg-1" });
    expect(w.tables.strategy_changes![0]!.status).toBe("pending");
  });
  it("a value written by a person is never replaced by default: asks for «Sustituir» (S10, T10)", async () => {
    const { deps, ctx } = setup({}, async () => ({
      ok: false,
      code: "needs_confirmation",
      message: "Sustituiría un valor…",
      fields: ["win_rate_target"],
    }));
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: false, code: "needs_confirmation", changeId: "chg-1" });
    expect(vi.mocked(deps.apply).mock.calls[0]![2]).not.toHaveProperty("overwrite");
  });
  it("a second click or a retry applies nothing twice and shows no error (T11)", async () => {
    const { deps, ctx } = setup();
    await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    const again = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(again).toMatchObject({ ok: true, changeId: "chg-1" });
    expect(deps.apply).toHaveBeenCalledTimes(1);
    expect(deps.decide).toHaveBeenCalledTimes(1);
  });
  it("an accepted suggestion with its change still pending applies that one (retry after a failure)", async () => {
    const { deps, ctx } = setup({
      sug: { status: "approved" },
      changes: [{ id: "chg-9", org_id: "org", suggestion_id: "sug-1", status: "pending" }],
    });
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: true, changeId: "chg-9" });
    expect(deps.decide).not.toHaveBeenCalled();
  });
  it("losing the race on the change answers as already applied, not as an error", async () => {
    const { deps, ctx, w } = setup({}, async () => {
      w.tables.strategy_changes![0]!.status = "applied";
      return { ok: false, code: "status", message: "Esta propuesta ya no está pendiente." };
    });
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r.ok).toBe(true);
  });
  it.each([["ae"], ["sdr"], ["deal_desk"]])(
    "%s cannot apply a proposal about a segment: it does not even exist for them (T19)",
    async (role) => {
      const { deps, ctx } = setup();
      await expect(applySuggestionCore(ctx([role]), "sug-1", { now: NOW }, deps)).rejects.toThrow(
        "Sugerencia no encontrada",
      );
      expect(deps.decide).not.toHaveBeenCalled();
      expect(deps.apply).not.toHaveBeenCalled();
    },
  );
  it("a suggestion without a change is not applied here", async () => {
    const { deps, ctx } = setup({ sug: { strategy: { ...s.strategy, change: undefined } } });
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: false, code: "no_change" });
    expect(deps.decide).not.toHaveBeenCalled();
  });
  it("a dismissed one stays dismissed", async () => {
    const { deps, ctx } = setup({ sug: { status: "dismissed" } });
    const r = await applySuggestionCore(ctx(), "sug-1", { now: NOW }, deps);
    expect(r).toMatchObject({ ok: false, code: "status" });
    expect(deps.apply).not.toHaveBeenCalled();
  });
});
