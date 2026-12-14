// The monthly EUR limit on integrations (org_budgets.monthly_limit) can be changed only by the Owner; everyone else
// who hits it is told whom to ask (specs/tanda-flujos CA5, CA6). Pure, so the server error, the reading screen and
// Conexiones say the same thing.
export const LIMIT_ERROR = "Has llegado al límite mensual de gasto en fuentes.";
export const ASK_OWNER_LIMIT = "Pídele al Owner que suba el límite.";
/** FL-85: the AI cap paused something and the person is not the Owner (Inicio and the strategy review line). */
export const ASK_OWNER = "Pídele al Owner que lo revise.";

/** True for the error a reading stores when the limit stopped it (any wording it had). */
export function isLimitError(text: string | null | undefined): boolean {
  return !!text && text.startsWith(LIMIT_ERROR.replace(/\.$/, ""));
}

/** What to do about the limit: the Owner goes to Conexiones, anyone else asks the Owner. */
export function limitAdvice(isOwner: boolean): { owner: boolean; text: string } {
  return isOwner
    ? { owner: true, text: "Súbelo en Conexiones." }
    : { owner: false, text: ASK_OWNER_LIMIT };
}
