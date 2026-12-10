// Deciding an experiment can leave a strategic suggestion, whose `strategy` only the server writes (ADR-001), so the screen
// goes through here: Owner or Sales Leader only. The experiment itself is read and saved with the person's session (its RLS).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { userCtx } from "@/lib/agent.functions";
import type { DecisionInput } from "@/lib/experiments";
import type { Db } from "@/lib/org-data";

export const decideExperimentNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: DecisionInput & { id: string }) => ({
    id: String(d.id),
    input: {
      decision: d.decision,
      result: String(d.result ?? ""),
      learning: String(d.learning ?? ""),
      next_review_on: d.next_review_on ? String(d.next_review_on) : null,
      change_element: d.change_element ?? null,
      change_note: String(d.change_note ?? ""),
    } satisfies DecisionInput,
  }))
  .handler(async ({ data, context }) => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    if (!ctx.roles.some((r) => r === "owner" || r === "sales_leader"))
      throw new Error("Solo Owner o Sales Leader pueden decidir un experimento.");
    const { decideExperiment } = await import("@/lib/experiments-core");
    return decideExperiment(ctx, data.id, data.input);
  });
