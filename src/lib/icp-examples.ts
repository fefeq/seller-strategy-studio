// onboarding-v3 D14 (pure; tested): the account profiles the ICP block proposes are examples of the ICP, kept on the ICP
// itself (icp_profiles.example_accounts, migration 0110), never rows in Cuentas and never tied to a real domain. They
// become accounts only through a real search or a person adding them explicitly.
import type { Json } from "@/integrations/supabase/types";

export type IcpExample = { name: string; why: string | null };
export const MAX_EXAMPLES = 10;

/** Cleans what the AI proposed: name and reason only (the domain is dropped on purpose), deduplicated, at most ten. */
export function icpExamples(
  raw: readonly { name?: unknown; why?: unknown; domain?: unknown }[] | null | undefined,
): IcpExample[] {
  const seen = new Set<string>();
  const out: IcpExample[] = [];
  for (const r of raw ?? []) {
    const name =
      typeof r?.name === "string" ? r.name.replace(/\s+/g, " ").trim().slice(0, 200) : "";
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const why = typeof r.why === "string" && r.why.trim() ? r.why.trim().slice(0, 500) : null;
    out.push({ name, why });
    if (out.length === MAX_EXAMPLES) break;
  }
  return out;
}

/** Reads the stored jsonb; anything malformed is skipped. */
export function readIcpExamples(raw: Json | null | undefined): IcpExample[] {
  return Array.isArray(raw) ? icpExamples(raw as { name?: unknown; why?: unknown }[]) : [];
}
