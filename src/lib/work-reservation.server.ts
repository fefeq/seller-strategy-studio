// Reservation taken in job_locks before paid work (G-004). Needs the privileged client. The row stays after the
// work: an automatic attempt that finds it never spends again. `locked_until` is the lease of the attempt in
// progress, so a person can repeat the work once it ended (releaseWork) but not twice at the same time.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;
const LEASE_MS = 10 * 60_000;
const FAILED = "No se ha podido reservar la tarea. No se ha gastado nada.";

export async function reserveWork(
  db: Db,
  name: string,
  opts: { repeat?: boolean } = {},
): Promise<boolean> {
  const now = new Date();
  const lease = {
    last_run_at: now.toISOString(),
    locked_until: new Date(now.getTime() + LEASE_MS).toISOString(),
  };
  const { error } = await db.from("job_locks").insert({ name, ...lease });
  if (!error) return true;
  if (error.code !== "23505") throw new Error(FAILED);
  if (!opts.repeat) return false;
  // A repeat takes over only an attempt that already ended (compare-and-swap on the lease).
  const taken = await db
    .from("job_locks")
    .update(lease)
    .eq("name", name)
    .lte("locked_until", now.toISOString())
    .select("name");
  if (taken.error) throw new Error(FAILED);
  return (taken.data ?? []).length === 1;
}

export async function releaseWork(db: Db, name: string) {
  await db.from("job_locks").update({ locked_until: new Date().toISOString() }).eq("name", name);
}
