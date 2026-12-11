// «Rehacer con IA» for one onboarding block. Leadership only, like the rest of the strategy setup.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Db } from "@/lib/org-data";
import { userCtx } from "@/lib/agent.functions";
import { mergeBlock, REDO_HINT_MAX, type BlockId } from "@/lib/onboarding";
import type { SetupProposal } from "@/lib/setup-extraction";
import type { Json } from "@/integrations/supabase/types";

const BLOCK = z.enum([
  "company",
  "icp",
  "segments",
  "positioning",
  "messages",
  "goals",
  "products",
]);
const HINT = z
  .string()
  .trim()
  .min(2, "Escribe qué quieres que cambie (al menos un par de palabras).")
  .max(
    REDO_HINT_MAX,
    `El texto es demasiado largo: el máximo son ${REDO_HINT_MAX.toLocaleString("es-ES")} caracteres. Recórtalo y vuelve a intentarlo.`,
  );

export const redoOnboardingBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const r = z.object({ block: BLOCK, hint: HINT }).safeParse(d);
    if (!r.success) throw new Error(r.error.issues[0]?.message ?? "La indicación no es válida.");
    return r.data;
  })
  .handler(async ({ data, context }) => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    if (!ctx.roles.some((r) => r === "owner" || r === "sales_leader"))
      throw new Error("Solo el Owner o el Sales Leader pueden rehacer la estrategia.");
    const { data: s } = await ctx.db
      .from("onboarding_sessions")
      .select("proposal")
      .eq("org_id", ctx.orgId)
      .eq("user_id", ctx.userId)
      .maybeSingle();
    const prev = s?.proposal as unknown as SetupProposal | null;
    if (!prev) throw new Error("Aún no hay propuesta: primero deja que Nokko lea tus fuentes.");
    const { redoBlockCore } = await import("@/lib/setup-extract.server");
    const next = await redoBlockCore(ctx, prev, data.block, data.hint);
    const merged = mergeBlock(prev, next, data.block as BlockId);
    const { error } = await ctx.db
      .from("onboarding_sessions")
      .update({ proposal: merged as unknown as Json, updated_at: new Date().toISOString() })
      .eq("org_id", ctx.orgId)
      .eq("user_id", ctx.userId);
    if (error) throw new Error(error.message);
    return merged;
  });

/**
 * onboarding-v3 D2/CA2: the three core answers prefilled by the AI from the company web or pasted material. Proposes
 * only: nothing is saved here, the person confirms or corrects them on screen. Leadership only, like the onboarding.
 */
export const prefillBasics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    const r = z
      .object({
        url: z.string().trim().max(500).default(""),
        text: z.string().max(40_000).default(""),
      })
      .safeParse(d ?? {});
    if (!r.success) throw new Error("La web o el texto no son válidos.");
    if (!r.data.url && !r.data.text.trim())
      throw new Error(
        "Escribe la web de tu empresa o pega tu material para precargar las respuestas.",
      );
    return r.data;
  })
  .handler(async ({ data, context }) => {
    const ctx = await userCtx(context.supabase as Db, context.userId);
    if (!ctx.roles.some((r) => r === "owner" || r === "sales_leader"))
      throw new Error("Solo el Owner o el Sales Leader pueden preparar la estrategia.");
    const { readSite } = await import("@/lib/setup-extract.server");
    const { ask } = await import("@/lib/ai-gateway");
    const { PREFILL_SCHEMA, PREFILL_SYSTEM, parsePrefill } =
      await import("@/lib/onboarding-basics");
    const site = data.url ? await readSite(data.url).catch(() => "") : "";
    if (!site && !data.text.trim())
      throw new Error("No he podido leer esa web. Escribe las respuestas o pega tu material.");
    const raw = await ask(
      PREFILL_SYSTEM,
      JSON.stringify({
        empresa: ctx.orgName,
        web: site ? site.slice(0, 15_000) : null,
        material: data.text.trim() ? data.text.slice(0, 20_000) : null,
      }),
      {
        effort: "low",
        schema: { name: "onboarding_basics", schema: PREFILL_SCHEMA },
        usage: { ...ctx, trigger: "manual", need: "onboarding_basics" },
      },
    );
    return parsePrefill(raw);
  });
