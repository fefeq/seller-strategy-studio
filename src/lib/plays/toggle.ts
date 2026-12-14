import { CATALOG, type Play } from "./catalog";
import { checkToggle } from "./status";
import type { ToolCtx } from "@/lib/agent/tool-kit";
import { errorText, UserError } from "@/lib/errors";

// The one write of play_states, shared by the /plays screen (plays.functions.ts) and the agent tool set_play_enabled, so both answer the same:
// role and block are checked here because privileged clients (Telegram, cron) skip RLS and the database does not know the catalogue.

export function mustPlay(id: string): Play {
  const p = CATALOG.find((x) => x.id === id);
  if (!p)
    throw new UserError(`No existe el play «${id}». Consulta los disponibles con list_plays.`);
  return p;
}

export async function togglePlay(
  c: Pick<ToolCtx, "db" | "orgId" | "userId" | "roles">,
  playId: string,
  enabled: boolean,
) {
  const play = mustPlay(playId);
  const check = checkToggle({ play, roles: c.roles, enable: enabled });
  if (!check.ok) throw new Error(check.error);
  const { error } = await c.db
    .from("play_states")
    .upsert(
      { org_id: c.orgId, play_id: play.id, enabled, updated_by: c.userId },
      { onConflict: "org_id,play_id" },
    );
  // The agent and the assistants server show this text as it comes: never the database wording.
  if (error)
    throw new Error(
      errorText(error, "No he podido guardar el cambio del play. Vuelve a intentarlo."),
    );
  const closes = !enabled && play.detectors.length > 0;
  return {
    play_id: play.id,
    enabled,
    mensaje: `${play.title}: ${enabled ? "Activado" : "Pausado"}.${closes ? " Sus sugerencias pendientes se cerrarán en la siguiente sincronización y quedan en el historial." : ""}`,
  };
}
