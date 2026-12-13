/** The fields «Guardar deal» writes; the stage is saved on its own, so it never counts as an unsaved edit. */
export const DEAL_FORM_KEYS = [
  "name",
  "amount",
  "close_date",
  "probability",
  "health",
  "meddpicc",
  "forecast_category",
  "source",
  "segment_id",
  "partner_id",
] as const;

/** True when the form holds edits that the saved deal does not (null and undefined are the same). */
export function dealFormDirty(
  form: Record<string, unknown>,
  saved: Record<string, unknown>,
): boolean {
  return DEAL_FORM_KEYS.some(
    (k) => JSON.stringify(form[k] ?? null) !== JSON.stringify(saved[k] ?? null),
  );
}
