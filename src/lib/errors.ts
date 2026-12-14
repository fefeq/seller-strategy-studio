// User-facing error text. Supabase/PostgREST, auth and network errors arrive in English; this turns
// them into «what happened + what to do» in Spanish (Nokko voice). Our own messages pass through.

import { filesLimitText } from "@/lib/onboarding-files-limit";

/** An error whose message we wrote for the person, with no provider or database text in it (specs/mcp-gasto D8). */
export class UserError extends Error {}

type ErrLike = { message?: unknown; code?: unknown; status?: unknown } | string | null | undefined;

/** The one text of an expired session; the toast host adds the «Entrar» action to exactly this message. */
export const SESSION_EXPIRED_TEXT = "Tu sesión ha caducado. Vuelve a entrar para seguir.";

const GENERIC = "Algo ha fallado. Vuelve a intentarlo y, si se repite, recarga la página.";

/** [test on code or message, Spanish text]. First match wins. */
const RULES: [(code: string, msg: string, status: number) => boolean, string][] = [
  [
    (c) => c === "23505",
    "Ya existe un registro con esos datos. Revisa si está duplicado o cambia el valor.",
  ],
  [
    (c) => c === "23503",
    "Hay otros datos que dependen de este registro. Quita primero esa relación y vuelve a intentarlo.",
  ],
  [(c) => c === "23502", "Falta un campo obligatorio. Complétalo y vuelve a guardar."],
  [
    (c) => c === "23514" || c === "22P02" || c === "22007" || c === "22008",
    "Algún valor no tiene el formato correcto. Revisa los campos y vuelve a intentarlo.",
  ],
  [
    (c, m) =>
      c === "42501" ||
      /row-level security|permission denied|not allowed|insufficient privilege/i.test(m),
    "Tu rol no permite hacer este cambio. Pídeselo al Owner o a un Sales Leader de la empresa.",
  ],
  [
    (c, m, s) =>
      c === "PGRST301" ||
      /jwt|session.*(expired|missing)|refresh token|not authenticated|auth session missing/i.test(
        m,
      ) ||
      s === 401,
    SESSION_EXPIRED_TEXT,
  ],
  [
    (c, m) => c === "PGRST116" || /no rows|0 rows|not found/i.test(m),
    "Ese registro ya no existe. Recarga la página para ver los datos actuales.",
  ],
  [
    (_c, m) => /invalid login credentials/i.test(m),
    "El email o la contraseña no son correctos. Revísalos o entra con Google.",
  ],
  [
    (_c, m) => /email not confirmed/i.test(m),
    "Aún no has confirmado tu email. Abre el enlace que te enviamos y vuelve a entrar.",
  ],
  [
    (_c, m) => /user already registered|already been registered/i.test(m),
    "Ya hay una cuenta con ese email. Entra con tu contraseña o con Google.",
  ],
  [
    (_c, m) => /password should be|password is too weak|weak password/i.test(m),
    "La contraseña es demasiado débil. Usa al menos 8 caracteres combinando letras y números.",
  ],
  [
    (_c, m, s) => s === 429 || /rate limit|too many requests/i.test(m),
    "Demasiados intentos seguidos. Espera un minuto y vuelve a intentarlo.",
  ],
  [
    (_c, m, s) => s === 402 || /payment required|credits|quota/i.test(m),
    "Se ha agotado el saldo de IA del espacio de trabajo. Recárgalo en Lovable y vuelve a intentarlo.",
  ],
  [
    (_c, m) =>
      /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out/i.test(
        m,
      ),
    "No hay conexión con el servidor. Comprueba tu conexión y vuelve a intentarlo.",
  ],
];

/** True when the browser dropped the request (offline, or a long call cut by the device) rather than the server answering. */
export function isNetworkError(e: unknown): boolean {
  const m = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out/i.test(
    m,
  );
}

/** Heuristic: our own messages are Spanish; Supabase/auth/network ones are English. */
function looksSpanish(m: string) {
  return (
    /[áéíóúñ¿¡]/i.test(m) ||
    (/\b(no|el|la|los|las|de|del|una?|para|con|ya|tu|es|hay|está)\b/i.test(m) &&
      !/\b(the|is|are|not|failed|error|violates|invalid|with)\b/i.test(m))
  );
}

/** Columns whose check constraints people hit while typing, so the message can name the field. */
const CHECK_FIELDS: Record<string, string> = {
  win_rate_target: "Win rate objetivo %",
  gross_margin_pct: "Margen bruto %",
  ae_quota: "Cuota anual AE",
  acv_min: "ACV mín",
  acv_max: "ACV máx",
  cac_target: "CAC objetivo",
  payback_months: "Payback objetivo",
  cycle_days: "Ciclo (días)",
  amount: "Importe",
  currency: "Moneda",
  period: "Periodo",
  plan_revenue: "Ingresos plan",
  plan_cost_to_serve: "Coste de servir plan",
  plan_acquisition: "Adquisición plan",
  plan_new_customers: "Clientes nuevos plan",
  actual_revenue: "Ingresos reales",
  actual_cost_to_serve: "Coste de servir real",
};

/** «El valor de «Margen bruto %» no es válido…» when Postgres names a check constraint we know. */
function checkFieldText(code: string, msg: string): string | null {
  if (code !== "23514") return null;
  const constraint = /constraint "([a-z0-9_]+)"/i.exec(msg)?.[1];
  if (!constraint) return null;
  const col = Object.keys(CHECK_FIELDS)
    .sort((a, b) => b.length - a.length)
    .find((c) => constraint.endsWith(`_${c}_check`));
  return col
    ? `El valor de «${CHECK_FIELDS[col]}» no es válido y no se ha guardado. Corrígelo y vuelve a intentarlo.`
    : null;
}

/** A server-side input check (zod) fails with its issue list as JSON; turn the first issue into Spanish. */
function validationText(msg: string): string | null {
  if (!/^\s*\[/.test(msg)) return null;
  let issues: unknown;
  try {
    issues = JSON.parse(msg);
  } catch {
    return null;
  }
  const first = Array.isArray(issues)
    ? (issues[0] as
        { code?: unknown; message?: unknown; origin?: unknown; type?: unknown } | undefined)
    : undefined;
  if (!first || typeof first !== "object" || !("code" in first)) return null;
  if (typeof first.message === "string" && looksSpanish(first.message)) return first.message;
  const path = (first as { path?: unknown }).path;
  const onFiles = Array.isArray(path) && path[path.length - 1] === "files";
  if (first.code === "too_big" && first.origin !== "string" && first.type !== "string" && onFiles)
    return filesLimitText();
  const isText = first.origin === "string" || first.type === "string";
  if (first.code === "too_big")
    return isText
      ? "El texto es demasiado largo. Recórtalo y vuelve a intentarlo."
      : "Algún valor es demasiado grande. Revísalo y vuelve a intentarlo.";
  if (first.code === "too_small")
    return isText
      ? "El texto es demasiado corto o está vacío. Complétalo y vuelve a intentarlo."
      : "Algún valor es demasiado pequeño. Revísalo y vuelve a intentarlo.";
  return "Algún dato no es válido. Revisa lo que has escrito y vuelve a intentarlo.";
}

/** Spanish, actionable text for any error value shown to a person. */
export function errorText(e: unknown, fallback = GENERIC): string {
  const err = e as ErrLike;
  const msg = typeof err === "string" ? err : typeof err?.message === "string" ? err.message : "";
  const code = typeof err === "object" && err && typeof err.code === "string" ? err.code : "";
  const status = typeof err === "object" && err && typeof err.status === "number" ? err.status : 0;
  const invalid = validationText(msg);
  if (invalid) return invalid;
  const field = checkFieldText(code, msg);
  if (field) return field;
  // Our own Clay texts (clayErrorText) keep their cause: the status rules below speak of the session and of AI credit.
  if (/^(Clay |Esa búsqueda de Clay )/.test(msg) && looksSpanish(msg) && !/https?:/.test(msg))
    return msg;
  for (const [test, text] of RULES) if (test(code, msg, status)) return text;
  if (msg && looksSpanish(msg)) return msg;
  return fallback;
}

/** For the line of a background job: there is no page to reload and nobody to retry at once. */
export const NOTE_FALLBACK = "No se pudo completar esta parte. Vuelve a intentarlo más tarde.";
/**
 * Text of an error for a note a person reads later (autopilot, discoveries). A message we wrote ourselves, in Spanish,
 * stays as it is: the status and keyword rules above are for errors of the session and the database, and would turn
 * «clave de Gemini inválida» (401) into «Tu sesión ha caducado». Anything else never shows its raw text.
 */
export function noteErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return msg && looksSpanish(msg) ? msg : errorText(e, NOTE_FALLBACK);
}
