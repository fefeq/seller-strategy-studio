// specs/arreglos-auditoria · P-022. Errors saved by background jobs reach the toast and «Avisos» as stored text,
// some written before the providers' texts were cleaned: anything with a URL or the provider's English is replaced.

export const QUOTA_ERROR =
  "Se ha agotado la cuota del proveedor. Revisa el plan de esa integración y vuelve a intentarlo.";
export const PROVIDER_ERROR = "El proveedor ha devuelto un error. Vuelve a intentarlo más tarde.";

export function jobErrorText(text: string): string {
  if (/quota|exceeded|\bcredits?\b/i.test(text)) return QUOTA_ERROR;
  if (/https?:\/\/|\b(the|you|your|please|failed|invalid|server error|request)\b/i.test(text))
    return PROVIDER_ERROR;
  return text;
}
