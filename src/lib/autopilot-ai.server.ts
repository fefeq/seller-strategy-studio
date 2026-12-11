import { assertAiAllowed } from "@/lib/ai-budget";
import type { ToolCtx } from "@/lib/agent/tool-kit";
import { meetingBriefCore, accountContext } from "@/lib/ai-core";
import { ask } from "@/lib/ai-gateway";
import { loadAgentRules, rulesBlock } from "@/lib/knowledge-rules";
import { weekKey } from "@/lib/autopilot";

/** Same paid core for a newly reserved automatic action and a manually confirmed action. */
export async function executeAutopilotAi(
  c: ToolCtx,
  tool: string,
  args: { meeting_id?: string; account_id?: string; week?: string },
) {
  const canonicalWeek = weekKey(new Date());
  const logicalKey =
    tool === "autopilot_prepare_meeting" && args.meeting_id
      ? `meeting:${args.meeting_id}`
      : tool === "autopilot_review_account" && args.account_id
        ? `cooling:${args.account_id}:${canonicalWeek}`
        : null;
  if (!logicalKey) throw new Error("La propuesta del piloto no es válida.");
  const member = await c.db
    .from("org_members")
    .select("user_id")
    .eq("org_id", c.orgId)
    .eq("user_id", c.userId)
    .maybeSingle();
  if (member.error || !member.data) throw new Error("No perteneces a esta empresa.");
  const table = tool === "autopilot_prepare_meeting" ? "meetings" : "accounts";
  const record = await c.db
    .from(table)
    .select("id")
    .eq("org_id", c.orgId)
    .eq("id", args.meeting_id ?? args.account_id ?? "")
    .maybeSingle();
  if (record.error || !record.data) throw new Error("El registro no existe en esta empresa.");
  async function reserve() {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const lease = await supabaseAdmin.from("job_locks").insert({
      name: `autopilot-ai:${c.orgId}:${logicalKey}`,
      last_run_at: new Date().toISOString(),
    });
    if (lease.error?.code === "23505") return false;
    if (lease.error) throw new Error("No pude reservar la operación. No se ha llamado a la IA.");
    return true;
  }
  const scope = { orgId: c.orgId, userId: c.userId };
  // Run by the pilot alone it is automatic (the AI cap stops it); confirmed by a person it is theirs.
  const trigger = c.trigger ?? "manual";
  if (tool === "autopilot_prepare_meeting" && args.meeting_id) {
    const { data: m, error } = await c.db
      .from("meetings")
      .select("id,ai_brief,auto_prepped_at")
      .eq("org_id", c.orgId)
      .eq("id", args.meeting_id)
      .maybeSingle();
    if (error) throw error;
    if (!m) throw new Error("Reunión no encontrada");
    if (m.ai_brief || m.auto_prepped_at)
      return { mensaje: "La reunión ya estaba preparada. No se ha repetido la IA." };
    // Before reserving: a paused action must be able to run once the cap allows it.
    await assertAiAllowed({ db: c.db, orgId: c.orgId, trigger });
    if (!(await reserve()))
      return {
        mensaje: "Esta operación ya se reservó. No se ha repetido la IA. Revisa la actividad.",
      };
    const r = await meetingBriefCore(c.db, m.id, scope, {
      tool,
      trigger,
      withPerson: true,
      capChecked: true,
    });
    const saved = await c.db
      .from("meetings")
      .update({ auto_prepped_at: new Date().toISOString() })
      .eq("org_id", c.orgId)
      .eq("id", m.id);
    if (saved.error) throw saved.error;
    const resolved = await c.db
      .from("suggestions")
      .update({ status: "resolved" })
      .eq("org_id", c.orgId)
      .eq("dedupe_key", `meeting_no_prep:${m.id}`)
      .in("status", ["pending", "snoozed"]);
    return {
      mensaje: resolved.error
        ? `${r.brief}\nLa preparación está guardada, pero no pude cerrar el aviso anterior.`
        : r.brief,
    };
  }
  if (tool === "autopilot_review_account" && args.account_id) {
    const key = `account_cooling:${args.account_id}:${canonicalWeek}`;
    const done = await c.db
      .from("suggestions")
      .select("id")
      .eq("org_id", c.orgId)
      .eq("dedupe_key", key)
      .maybeSingle();
    if (done.error) throw done.error;
    if (done.data)
      return { mensaje: "La cuenta ya se repasó esta semana. No se ha repetido la IA." };
    const rules = await loadAgentRules(c);
    if (!rules.ok)
      throw new Error("No pude leer las reglas del equipo. Reintenta cuando estén disponibles.");
    const context = await accountContext(c.db, args.account_id, scope);
    await assertAiAllowed({ db: c.db, orgId: c.orgId, trigger });
    if (!(await reserve()))
      return {
        mensaje: "Esta operación ya se reservó. No se ha repetido la IA. Revisa la actividad.",
      };
    const review = await ask(
      `Eres un director comercial B2B. Repasa la cuenta que se enfría. Español neutro, tú, sin exclamaciones ni emoji. Usa solo el contexto. Tres líneas: Dónde estábamos, Riesgo y Siguiente paso. Nunca envíes mensajes.\n${rulesBlock(rules.rules, { withPerson: true })}`,
      context.slice(0, 18000),
      {
        effort: "low",
        usage: {
          ...scope,
          db: c.db,
          trigger,
          need: "account_cooling",
          tool,
          required: true,
          capChecked: true,
        },
      },
    );
    if (!review.trim()) throw new Error("La IA no devolvió un repaso válido. Revisa la actividad.");
    const { error } = await c.db.from("suggestions").upsert(
      {
        org_id: c.orgId,
        user_id: c.userId,
        detector: "account_cooling",
        dedupe_key: key,
        priority: 2,
        title: "Repaso de cuenta preparado",
        body: review.slice(0, 2000),
        link: `/accounts/${args.account_id}`,
      },
      { onConflict: "org_id,dedupe_key", ignoreDuplicates: true },
    );
    if (error) throw error;
    return { mensaje: review };
  }
  throw new Error("La propuesta del piloto no es válida.");
}
