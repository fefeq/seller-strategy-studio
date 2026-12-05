// onboarding-v3 D5: the company's own OpenRouter key. Only the Owner saves, changes or deletes it; saving checks it with
// OpenRouter first and stores it sealed (ai-key.server.ts). These functions answer only the state: the key never comes
// back to the browser. Members read the state with the org_ai_key_status RPC (useAiKey in components/ai-key-card.tsx).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Db } from "@/lib/org-data";
import { userCtx } from "@/lib/agent.functions";
import { AI_KEY_STEP } from "@/lib/ai-key";

const mustOwner = (roles: string[]) => {
  if (!roles.includes("owner")) throw new Error(AI_KEY_STEP.owner);
};

export const saveAiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ key: z.string().max(400) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = await userCtx(context.supabase as Db, context.userId);
    mustOwner(c.roles);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { saveCompanyKey } = await import("@/lib/ai-key.server");
    return saveCompanyKey(supabaseAdmin, c.orgId, context.userId, data.key);
  });

export const deleteAiKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const c = await userCtx(context.supabase as Db, context.userId);
    mustOwner(c.roles);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deleteCompanyKey } = await import("@/lib/ai-key.server");
    await deleteCompanyKey(supabaseAdmin, c.orgId);
    return { ok: true as const };
  });
