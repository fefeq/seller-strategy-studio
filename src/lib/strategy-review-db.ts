// Database side of the strategic review (SDD-20261027 F4): who may ask, last review, month budget, saving, usage and
// writing the suggestions through the same reconcile path as the fixed rules. The AI call is injected.
import type { TrackedAskOpts } from "@/lib/ai-gateway";
import type { Json } from "@/integrations/supabase/types";
import type { ToolCtx } from "@/lib/agent/tool-kit";
import { canUseAdvisor } from "@/lib/advisor";
import { monthBudget } from "@/lib/orchestrator/runner";
import { syncStrategySuggestions } from "@/lib/strategy-core";
import { dedupeAgainstFixed, type ReviewDepth, type ReviewMode } from "@/lib/strategy-review";
import { loadCurrentValues, loadReviewSources } from "@/lib/strategy-review-load";
import { aiPaused } from "@/lib/ai-budget";
import type { Db } from "@/lib/org-data";
import {
  runReview,
  type ReviewDeps,
  type ReviewResult,
  type LastReview,
} from "@/lib/strategy-review-core";
import { readSuggestions } from "@/lib/strategy-review-read";
import { parseStrategy } from "@/lib/strategy-suggestions";
import { safeErrorLog } from "@/lib/agent/safe-error-log";

export const REVIEW_FORBIDDEN =
  "Solo el Owner y el Sales Leader pueden pedir una revisión estratégica con IA";

export async function lastReview(
  ctx: Pick<ToolCtx, "db" | "orgId">,
): Promise<(LastReview & { mode: string; depth: string }) | null> {
  const { data } = await ctx.db
    .from("strategy_reviews")
    .select("id,created_at,input_fingerprint,suggestions,mode,depth")
    .eq("org_id", ctx.orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data
    ? {
        id: data.id,
        created_at: data.created_at,
        fingerprint: data.input_fingerprint,
        suggestions: readSuggestions(data.suggestions),
        mode: data.mode,
        depth: data.depth,
      }
    : null;
}

export type ReviewOutcome = ReviewResult & { created_at: string | null };

export async function executeReview(
  ctx: ToolCtx,
  opts: { mode: ReviewMode; depth: ReviewDepth },
  ask: (system: string, user: string, opts: TrackedAskOpts) => Promise<string>,
  now = new Date(),
): Promise<ReviewOutcome> {
  if (!canUseAdvisor(ctx.roles)) throw new Error(REVIEW_FORBIDDEN);
  const [last, sources, budget, current] = await Promise.all([
    lastReview(ctx),
    loadReviewSources(ctx.db, ctx.orgId),
    monthBudget(ctx),
    loadCurrentValues(ctx.db, ctx.orgId),
  ]);
  const res = await runReview({
    sources,
    current,
    mode: opts.mode,
    depth: opts.depth,
    last,
    budget: { limit: budget.limit, spent: budget.counted },
    // A person asks for it; the gateway logs what it cost, as soon as the provider answers.
    ask: (system, user, askOpts) =>
      ask(system, user, {
        ...askOpts,
        usage: {
          db: ctx.db,
          orgId: ctx.orgId,
          userId: ctx.userId,
          trigger: "manual",
          need: "strategy_review",
        },
      }),
  });
  if (res.status !== "fresh") return { ...res, created_at: last?.created_at ?? null };
  const shown = await saveReview(ctx.db, ctx.orgId, res, opts, ctx.userId, now);
  return { ...res, suggestions: shown, created_at: now.toISOString() };
}

/** Saves a fresh review and writes its suggestions; returns the ones shown (CA-47). Shared by the manual and the Monday run. */
async function saveReview(
  db: Db,
  orgId: string,
  res: ReviewResult,
  opts: { mode: ReviewMode; depth: ReviewDepth },
  createdBy: string | null,
  now: Date,
) {
  const { data: open } = await db
    .from("suggestions")
    .select("dedupe_key,strategy")
    .eq("org_id", orgId)
    .eq("status", "pending")
    .like("detector", "strategy\\_%");
  const fixed = (open ?? []).flatMap((r) => {
    const m = parseStrategy(r.strategy);
    return m ? [{ dedupe_key: r.dedupe_key, strategy: m }] : [];
  });
  const shown = dedupeAgainstFixed(res.suggestions, fixed);
  // R5: the suggestions first. If writing them fails this throws before the review is stored, so the next run does
  // not reuse a review whose suggestions never reached the queue.
  // ADR-001: `strategy` is written by the server only. The role was checked by the caller and the sync filters by company.
  const { trustedSuggestionsDb } = await import("@/lib/suggestions-writer.server");
  await syncStrategySuggestions(await trustedSuggestionsDb(), orgId, shown, now);
  const { error } = await db.from("strategy_reviews").insert({
    org_id: orgId,
    mode: opts.mode,
    depth: opts.depth,
    input_fingerprint: res.fingerprint!,
    suggestions: shown as unknown as NonNullable<Json>,
    created_by: createdBy,
  });
  if (error) console.error("strategy review: save failed", safeErrorLog(error));
  return shown;
}

export type AutomaticStatus =
  "fresh" | "reused" | "no_data" | "paused_cap" | "paused_unread" | "error" | "invalid";
export const AUTOMATIC_REVIEW = { mode: "normal", depth: "low" } as const;

/**
 * specs/bucle-visible D1, D3, S4: the Monday review of one company, run by the hourly job with the privileged client and
 * no person. Automatic AI: with the cap reached or the spend unreadable it never asks (aiPaused before runReview); the
 * gateway checks the cap again and logs the call with user null and trigger «automatic». It never creates nor applies a
 * change: its suggestions wait in the queue for who may decide them. `created_by` null marks it as the Monday one.
 */
export async function executeAutomaticReview(
  db: Db,
  orgId: string,
  now: Date,
  ask: (system: string, user: string, opts: TrackedAskOpts) => Promise<string>,
): Promise<{ status: AutomaticStatus; created: number }> {
  const reason = await aiPaused({ db, orgId });
  if (reason) return { status: reason === "cap" ? "paused_cap" : "paused_unread", created: 0 };
  const [last, sources, current] = await Promise.all([
    lastReview({ db, orgId }),
    loadReviewSources(db, orgId),
    loadCurrentValues(db, orgId),
  ]);
  const res = await runReview({
    sources,
    current,
    ...AUTOMATIC_REVIEW,
    last,
    // The cap of automatic AI is the USD one, checked above and again by the gateway (D1).
    budget: { limit: null, spent: 0 },
    ask: (system, user, askOpts) =>
      ask(system, user, {
        ...askOpts,
        usage: { db, orgId, userId: null, trigger: "automatic", need: "strategy_review" },
      }),
  });
  if (res.status === "budget") return { status: "error", created: 0 };
  // R1: an answer that could not be read already cost; only a provider failure is worth another try.
  if (res.status === "error")
    return { status: res.failure === "invalid" ? "invalid" : "error", created: 0 };
  if (res.status !== "fresh") return { status: res.status, created: 0 };
  try {
    const shown = await saveReview(db, orgId, res, AUTOMATIC_REVIEW, null, now);
    return { status: "fresh", created: shown.length };
  } catch (e) {
    console.error("monday strategy review: not saved", orgId, safeErrorLog(e));
    return { status: "error", created: 0 };
  }
}
