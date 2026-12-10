// Reservation taken in job_locks before paid work (G-004). Needs the privileged client. An attempt that finds
// the name taken must not spend again.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function reserveWork(db: SupabaseClient<Database>, name: string): Promise<boolean> {
  const { error } = await db
    .from("job_locks")
    .insert({ name, last_run_at: new Date().toISOString() });
  if (error?.code === "23505") return false;
  if (error) throw new Error("No se ha podido reservar la tarea. No se ha gastado nada.");
  return true;
}
