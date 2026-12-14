// specs/ui-amigable (plan técnico, capas 3 y 4): the filters of Cuentas, pure so the list, the card «Completa N cuentas»
// of Inicio and «Completar cuentas» (components/parallel.tsx) count the same accounts.

export type AccountFilter = "todas" | "mias" | "atencion" | "sin-completar";
/** The four exclusive pills, in the order they are shown. */
export const ACCOUNT_FILTERS: readonly AccountFilter[] = [
  "todas",
  "mias",
  "atencion",
  "sin-completar",
];

/** The optional `?filtro=` of /accounts; an unknown value is `undefined`. */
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

/** «Necesitan atención»: red health only (plan técnico). */
export function needsAttention(a: { health: string | null }): boolean {
  return a.health === "red";
}

type Filterable = {
  owner_id: string | null;
  health: string | null;
  industry: string | null;
  size: string | null;
  country: string | null;
};

export function matchesAccountFilter(
  a: Filterable,
  filter: AccountFilter,
  userId: string | undefined,
): boolean {
  if (filter === "mias") return !!userId && a.owner_id === userId;
  if (filter === "atencion") return needsAttention(a);
  if (filter === "sin-completar") return incompleteAccount(a);
  return true;
}

/** The count of each pill, always over every account (not over the search). */
export function accountFilterCounts(
  accounts: readonly Filterable[],
  userId: string | undefined,
): Record<AccountFilter, number> {
  return Object.fromEntries(
    ACCOUNT_FILTERS.map((f) => [
      f,
      accounts.filter((a) => matchesAccountFilter(a, f, userId)).length,
    ]),
  ) as Record<AccountFilter, number>;
}

/**
 * The pill Cuentas opens on with no `?filtro=` (D6, D13): AE and SDR on «Mías», but only when they own at least one
 * account; everybody else (Owner and Sales Leader included) on «Todas».
 */
export function defaultAccountFilter(
  roles: readonly string[],
  accounts: readonly { owner_id: string | null }[],
  userId: string | undefined,
): AccountFilter {
  const leader = roles.some((r) => r === "owner" || r === "sales_leader");
  const rep = roles.some((r) => r === "ae" || r === "sdr");
  return !leader && rep && !!userId && accounts.some((a) => a.owner_id === userId)
    ? "mias"
    : "todas";
}

/** The ones that need attention go first; inside each group `compare` (score, or name) decides. */
export function sortAccounts<T extends { health: string | null }>(
  accounts: readonly T[],
  compare: (a: T, b: T) => number,
): T[] {
  return [...accounts].sort(
    (a, b) => Number(needsAttention(b)) - Number(needsAttention(a)) || compare(a, b),
  );
}
