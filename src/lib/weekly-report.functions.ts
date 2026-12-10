import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { userCtx } from "@/lib/agent.functions";
import type { Db } from "@/lib/org-data";

/** Owner or Sales Leader: build this week's report now (replaces the pending one) instead of waiting for Monday. */
export const generateWeeklyReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    if (!ctx.roles.some((r) => r === "owner" || r === "sales_leader"))
      throw new Error("Solo Owner o Sales Leader pueden generar el informe.");
    const [{ saveWeeklyReportNow }, { trustedSuggestionsDb }] = await Promise.all([
      import("@/lib/weekly-report.server"),
      import("@/lib/suggestions-writer.server"),
    ]);
    // ADR-001: the report replaces title and body of the pending one, which a member's session cannot change.
    return saveWeeklyReportNow(await trustedSuggestionsDb(), ctx.orgId);
  });
