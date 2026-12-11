// What the onboarding read, kept in Conocimiento (specs/onboarding-v2 CA6, D8, D13, D21; tested). One entry per source
// read well, per company and origin. The job writes with the privileged client (no RLS), so company and author are
// explicit; the section is never a binding one. An entry a person edited (`updated_by` set by the audit trigger) is
// never written over. No content is ever logged.
import type { Db } from "@/lib/org-data";
import { TEXT_BUDGET } from "@/lib/onboarding-source-refs";

export const KNOWLEDGE_TITLE = "Leído en la puesta en marcha";
export const KNOWLEDGE_BODY_MAX = TEXT_BUDGET;

export type KnowledgeEntry = { title: string; body: string };

const hostOf = (url: string) => {
  try {
    return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function entry(name: string, origin: string, text: string): KnowledgeEntry {
  const cut = text.length > KNOWLEDGE_BODY_MAX;
  return {
    title: `${KNOWLEDGE_TITLE} · ${name}`,
    body: `Origen: ${origin}\n\n${text.slice(0, KNOWLEDGE_BODY_MAX)}${cut ? "\n\n[Texto recortado]" : ""}`,
  };
}

/** The entries of a reading; a source without text (it failed) leaves none. */
export function knowledgeEntries(i: {
  url: string;
  site: string;
  docs: { name: string; text: string }[];
  pasted: string;
}): KnowledgeEntry[] {
  const out: KnowledgeEntry[] = [];
  if (i.url && i.site.trim()) out.push(entry(`Web · ${hostOf(i.url)}`, i.url, i.site.trim()));
  for (const d of i.docs)
    if (d.text.trim()) out.push(entry(d.name, `Documento ${d.name}`, d.text.trim()));
  if (i.pasted.trim()) out.push(entry("Texto pegado", "Texto pegado", i.pasted.trim()));
  return out.filter((e, n) => out.findIndex((x) => x.title === e.title) === n);
}

/** Creates or refreshes the entries of a company. Reading again never duplicates and never overwrites a person. */
export async function saveKnowledge(
  db: Db,
  who: { orgId: string; userId: string },
  entries: KnowledgeEntry[],
): Promise<void> {
  for (const e of entries) {
    const { data, error } = await db
      .from("knowledge_docs")
      .select("id,updated_by")
      .eq("org_id", who.orgId)
      .eq("section", "company")
      .eq("title", e.title);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    if (!rows.length) {
      const r = await db.from("knowledge_docs").insert({
        org_id: who.orgId,
        created_by: who.userId,
        section: "company",
        scope: "team",
        title: e.title,
        body: e.body,
      });
      if (r.error) throw new Error(r.error.message);
      continue;
    }
    // Any copy a person touched means the entry is theirs now.
    if (rows.some((x) => x.updated_by)) continue;
    const r = await db
      .from("knowledge_docs")
      .update({ body: e.body })
      .eq("org_id", who.orgId)
      .eq("id", rows[0]!.id)
      .is("updated_by", null);
    if (r.error) throw new Error(r.error.message);
  }
}
