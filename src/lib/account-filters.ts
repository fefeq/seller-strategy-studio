// specs/ui-amigable (plan técnico, capas 3 y 4): the filters of Cuentas, pure so the list, the card «Completa N cuentas»
// of Inicio and «Completar cuentas» (components/parallel.tsx) count the same accounts.

export type AccountFilter = "mias" | "atencion" | "sin-completar";
export const ACCOUNT_FILTERS: readonly AccountFilter[] = ["mias", "atencion", "sin-completar"];

/** The optional `?filtro=` of /accounts: an unknown value is no filter (Todas). */
export function readAccountFilter(v: unknown): AccountFilter | undefined {
  return ACCOUNT_FILTERS.find((f) => f === v);
}

/** «Sin completar»: sector, size or country is missing (the same rule «Completar cuentas» preselects). */
export function incompleteAccount(a: {
  industry: string | null;
  size: string | null;
  country: string | null;
}): boolean {
  return !a.industry || !a.size || !a.country;
}
