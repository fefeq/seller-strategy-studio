// «Nueva empresa»: is there already one of yours with this name or web? Pure, tested; reuses match.ts.
import { duplicateOf } from "@/lib/match";
import { cleanDomain } from "@/lib/leads";

export type OrgLike = { org_id: string; name: string; website?: string | null; archived?: boolean };

/** The most similar company you already belong to (archived ones too), or null. */
export function similarOrg<T extends OrgLike>(
  query: { name: string; website?: string | null },
  orgs: T[],
): { org: T; same: boolean } | null {
  if (!query.name.trim() && !query.website?.trim()) return null;
  const m = duplicateOf(
    { name: query.name, domain: query.website ?? null },
    orgs.map((o) => ({ id: o.org_id, name: o.name, domain: o.website ?? null, org: o })),
  );
  return m ? { org: m.item.org, same: m.kind === "same" } : null;
}

/** What the «Nueva empresa» form says about a similar company: why it looks the same and what each button really does,
 * so «enter the existing one» is never mistaken for «create» (bug «creo una empresa y no aparece», specs/onboarding-v3 H5). */
export function twinNotice(
  query: { name: string; website?: string | null },
  twin: { org: OrgLike; same: boolean },
): { text: string; createLabel: string; enterLabel: string; enteredToast: string } {
  const typed = query.name.trim() || "la nueva";
  const web = cleanDomain(query.website ?? null);
  const why =
    web && web === cleanDomain(twin.org.website ?? null)
      ? `usa la misma web (${web})`
      : twin.same
        ? "tiene el mismo nombre"
        : "tiene un nombre parecido";
  const existing = `«${twin.org.name}»${twin.org.archived ? " (archivada)" : ""}`;
  return {
    text: `Ya tienes ${existing}, que ${why}. Si es la misma empresa, entra en ella: no se creará ninguna nueva. Si es otra, créala.`,
    createLabel: `Crear «${typed}» como empresa nueva`,
    enterLabel: twin.org.archived
      ? `No crear: recuperar ${existing}`
      : `No crear: ir a ${existing}`,
    enteredToast: `No se creó ninguna empresa nueva: estás en «${twin.org.name}».`,
  };
}
