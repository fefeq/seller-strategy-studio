// ADR-001 (O-001): what a suggestion executes (`action`, `strategy`) is written only by service_role. A server function that
// runs with the person's session sends the same JWT as the browser, so it writes `suggestions` with this client. Call it only
// AFTER checking membership and role with that session, and scope every query by company: RLS does not apply here.
import type { Db } from "@/lib/org-data";

export async function trustedSuggestionsDb(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
