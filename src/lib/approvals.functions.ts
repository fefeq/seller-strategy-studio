// Deciding an approval from the queue (specs/cola-unica D6, S6): a thin wrapper of the decide_approval tool, so the
// screen, the agent and the queue share one core (claim first, the deal goes back if it cannot move). It runs with the
// person's session, never with the privileged client: guard_approval reads auth.uid().
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { userCtx } from "@/lib/agent.functions";
import { executeTool, type ToolCtx } from "@/lib/agent/tools";
import type { Db } from "@/lib/org-data";

export async function decideApprovalCore(
  ctx: ToolCtx,
  id: string,
  decision: "apply" | "skip",
): Promise<{ estado: string; mensaje?: string; ya_decidida?: boolean }> {
  return (await executeTool(ctx, "decide_approval", { approval_id: id, decision })) as {
    estado: string;
    mensaje?: string;
    ya_decidida?: boolean;
  };
}

export const decideApprovalNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; decision: "apply" | "skip" }) => ({
    id: String(d.id),
    decision: d.decision === "apply" ? ("apply" as const) : ("skip" as const),
  }))
  .handler(async ({ data, context }) => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    return decideApprovalCore(ctx, data.id, data.decision);
  });
