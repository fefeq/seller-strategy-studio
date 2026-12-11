// specs/bucle-visible D10, D13, S3 [OLI]: the line of Inicio («Esto pasó» / «Proponemos», or the state of the review) for
// Owner and Sales Leader only. The role is checked with the session before the privileged client reads anything, and
// every query filters by the company of the session. Other roles get null: no line, no hint that a review exists.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Db } from "@/lib/org-data";
import { userCtx } from "@/lib/agent.functions";
import { canUseAdvisor } from "@/lib/advisor";
import type { WeekLine } from "@/lib/strategy-weekly";

export type HomeWeekLine = (WeekLine & { owner: boolean }) | null;

export async function strategyWeekLineCore(
  ctx: { orgId: string; roles: string[] },
  admin: Db,
  load: (db: Db, orgId: string) => Promise<WeekLine | null>,
): Promise<HomeWeekLine> {
  if (!canUseAdvisor(ctx.roles)) return null;
  const line = await load(admin, ctx.orgId);
  return line ? { ...line, owner: ctx.roles.includes("owner") } : null;
}

export const strategyWeekLine = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HomeWeekLine> => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    if (!canUseAdvisor(ctx.roles)) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { loadWeekLine } = await import("@/lib/strategy-weekly.server");
    return strategyWeekLineCore(ctx, supabaseAdmin, (db, org) => loadWeekLine(db, org));
  });
