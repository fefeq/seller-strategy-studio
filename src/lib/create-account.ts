import type { QueryClient } from "@tanstack/react-query";
import type { Db } from "@/lib/org-data";
import { invalidateSetup } from "@/hooks/setup-invalidation";

/** Every cached list or search an account can appear in: the list, the pickers and the ⌘K palette (prefix keys). */
export function invalidateAccountSearches(qc: QueryClient) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["accounts"] }),
    qc.invalidateQueries({ queryKey: ["account-options"] }),
    qc.invalidateQueries({ queryKey: ["palette"] }),
  ]);
}

/** Creates one account with its plan. Refreshes the guide and every account search only after the insert succeeded, so a
 * company just created is found right away (specs/onboarding-v3, H1); returns the new id, or the error. */
export async function createAccount(
  supabase: Db,
  qc: QueryClient,
  input: { name: string; domain: string },
) {
  const { data: a, error } = await supabase
    .from("accounts")
    .insert({ name: input.name, domain: input.domain })
    .select()
    .single();
  if (error) return { id: null, error };
  await supabase.from("account_plans").insert({ account_id: a.id });
  await Promise.all([invalidateSetup(qc), invalidateAccountSearches(qc)]);
  return { id: a.id as string, error: null };
}
