// specs/bucle-visible D5, S10, ADR-001, ADR-002 §3 [OLI]: «Aplicar» on a review proposal that carries a change. One server
// action composes the usual deciders: decideSuggestionCore (accept, which also creates the pending change through
// create_strategy_change) and applyChange, always with the session of who decides; never a privileged client. Idempotent:
// an accepted suggestion with its change pending applies that change; one already applied answers «ya estaba aplicada».
// A value a person wrote is never replaced here: applyChange answers needs_confirmation and the screen asks «Sustituir».
import type { ToolCtx } from "@/lib/agent/tool-kit";
import { canActOnSuggestion } from "@/lib/suggestion-board";
import {
  canAcceptStrategy,
  canViewStrategy,
  isProposalWithChange,
} from "@/lib/strategy-suggestions";
import type { ApplyResult } from "@/lib/strategy-execute-core";

export type ApplyDeps = {
  decide: (
    ctx: ToolCtx,
    id: string,
    decision: "approve",
    opts: { reason?: string },
  ) => Promise<{ status: string; message: string }>;
  propose: (ctx: ToolCtx, s: { id: string; strategy: unknown }) => Promise<string | null>;
  apply: (ctx: ToolCtx, changeId: string, opts: { now?: Date }) => Promise<ApplyResult>;
};

export type ApplySuggestionResult =
  | { ok: true; changeId: string; undoUntil: string | null; message: string; already?: boolean }
  | { ok: false; code: string; message: string; changeId?: string; fields?: string[] };

export const APPLIED = "Estrategia actualizada";
const NOT_FOUND = "Sugerencia no encontrada";

async function defaultDeps(): Promise<ApplyDeps> {
  const [{ decideSuggestionCore }, core] = await Promise.all([
    import("@/lib/agent.functions"),
    import("@/lib/strategy-execute-core"),
  ]);
  return {
    decide: (ctx, id, d, o) => decideSuggestionCore(ctx, id, d, o),
    propose: (ctx, s) => core.proposeChange(ctx, s),
    apply: (ctx, id, o) => core.applyChange(ctx, id, o),
  };
}

async function changesOf(ctx: ToolCtx, suggestionId: string) {
  const { data } = await ctx.db
    .from("strategy_changes")
    .select("id,status,undo_until")
    .eq("org_id", ctx.orgId)
    .eq("suggestion_id", suggestionId);
  return (data ?? []) as { id: string; status: string; undo_until: string | null }[];
}

const applied = async (ctx: ToolCtx, id: string, already = false) => {
  const c = (await changesOf(ctx, id)).find((x) => x.status === "applied");
  return c
    ? ({
        ok: true,
        changeId: c.id,
        undoUntil: c.undo_until,
        message: already ? "Ya estaba aplicada" : APPLIED,
        ...(already ? { already: true } : {}),
      } as const)
    : null;
};

export async function applySuggestionCore(
  ctx: ToolCtx,
  id: string,
  opts: { reason?: string; now?: Date } = {},
  deps?: ApplyDeps,
): Promise<ApplySuggestionResult> {
  const d = deps ?? (await defaultDeps());
  const { data: s } = await ctx.db
    .from("suggestions")
    .select("id,status,detector,dedupe_key,strategy,user_id")
    .eq("id", id)
    .eq("org_id", ctx.orgId)
    .maybeSingle();
  // S3: who may not decide it does not learn it exists (same answer as decideSuggestionCore).
  if (
    !s ||
    !canActOnSuggestion(s, ctx.userId, ctx.roles) ||
    !canViewStrategy(s, ctx.roles) ||
    !canAcceptStrategy(ctx.roles, s.strategy)
  )
    throw new Error(NOT_FOUND);
  if (!isProposalWithChange(s.strategy))
    return {
      ok: false,
      code: "no_change",
      message: "Esta sugerencia no trae un cambio que aplicar; decídela como las demás.",
    };
  const done = await applied(ctx, id, true);
  if (done) return done;
  if (s.status === "pending") {
    const reason = opts.reason?.trim();
    await d.decide(ctx, id, "approve", reason ? { reason } : {});
  } else if (s.status !== "approved")
    return { ok: false, code: "status", message: "Ya estaba gestionada" };

  let changeId: string | null;
  try {
    changeId = await d.propose(ctx, s);
  } catch (e) {
    // Lost the race to another click that already applied it (T11).
    const raced = await applied(ctx, id, true);
    if (raced) return raced;
    return { ok: false, code: "conflict", message: e instanceof Error ? e.message : String(e) };
  }
  if (!changeId) return { ok: false, code: "no_change", message: "No hay un cambio que aplicar." };
  const r = await d.apply(ctx, changeId, { now: opts.now });
  if (r.ok)
    return (await applied(ctx, id)) ?? { ok: true, changeId, undoUntil: null, message: APPLIED };
  if (r.code === "status") {
    const raced = await applied(ctx, id, true);
    if (raced) return raced;
  }
  return {
    ok: false,
    code: r.code,
    message: r.message,
    changeId,
    ...(r.fields ? { fields: r.fields } : {}),
  };
}
