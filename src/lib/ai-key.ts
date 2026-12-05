// onboarding-v3 D5–D6 (pure; tested): every company pays its own AI with its own OpenRouter key (BYOK, one key covers
// every model). This module holds the rules that do not need I/O: what a key looks like, how a check or a failed call
// becomes a status and a message the person can act on (never an operator secret name), which key a call may use, and
// the copy of the onboarding step. The key itself lives sealed in org_ai_keys (migration 0112) and is only opened in
// server code (ai-key.server.ts).

export type AiKeyStatus = "ok" | "invalid" | "no_credit";
export type AiKeyErrorCode = "missing" | "invalid" | "no_credit" | "no_company";

export const OPENROUTER_KEYS_URL = "https://openrouter.ai/keys";
export const OPENROUTER_CREDITS_URL = "https://openrouter.ai/settings/credits";

/** Messages for the person (errorText lets our own Spanish texts through): what happened and what to do. */
export const AI_KEY_MESSAGES: Record<AiKeyErrorCode, string> = {
  missing:
    "Tu empresa todavía no tiene una clave de IA. El Owner la carga en Conexiones → IA (OpenRouter) o en el onboarding.",
  invalid:
    "La clave de IA de tu empresa no es válida o fue revocada. El Owner puede cambiarla en Conexiones → IA.",
  no_credit:
    "La clave de IA de tu empresa no tiene saldo: recárgala en openrouter.ai (Settings → Credits) y vuelve a intentarlo.",
  no_company:
    "No sé para qué empresa es esta petición de IA, así que no la hago. Vuelve a entrar en tu empresa y reinténtalo.",
};

/** A thrown error that carries only a code and the Spanish message: never the key, never a provider body. */
export class AiKeyError extends Error {
  constructor(readonly code: AiKeyErrorCode) {
    super(AI_KEY_MESSAGES[code]);
    this.name = "AiKeyError";
  }
}

/** OpenRouter keys look like «sk-or-v1-…». Checked before any network call, and the text is trimmed. */
export function looksLikeOpenRouterKey(raw: string): boolean {
  return /^sk-or-(v1-)?[A-Za-z0-9_-]{20,200}$/.test(raw.trim());
}

/** Result of the free check OpenRouter offers (GET /api/v1/key) → the status we store. */
export function keyCheckStatus(httpStatus: number, body: unknown): AiKeyStatus | "unreachable" {
  if (httpStatus === 401 || httpStatus === 403) return "invalid";
  if (httpStatus === 402) return "no_credit";
  if (httpStatus < 200 || httpStatus >= 300) return "unreachable";
  const d = (body as { data?: { limit_remaining?: unknown } } | null)?.data;
  const left = d?.limit_remaining;
  return typeof left === "number" && left <= 0 ? "no_credit" : "ok";
}

/** A failed AI call with the company key: which stored status it reveals (null = a transient failure, keep it). */
export function statusFromCall(httpStatus: number): Exclude<AiKeyStatus, "ok"> | null {
  if (httpStatus === 401 || httpStatus === 403) return "invalid";
  if (httpStatus === 402) return "no_credit";
  return null;
}

/** OpenRouter failure with the company key → message for the person (D6). */
export function companyAiErrorMessage(httpStatus: number): string {
  const s = statusFromCall(httpStatus);
  if (s) return AI_KEY_MESSAGES[s];
  if (httpStatus === 429) return "OpenRouter tiene demasiadas peticiones; inténtalo en un momento.";
  if (httpStatus === 404)
    return "Ningún modelo está disponible con la clave de IA de tu empresa. Revisa en openrouter.ai que tu cuenta tenga acceso a los modelos.";
  return httpStatus >= 500 || httpStatus === 0
    ? "OpenRouter no respondió; vuelve a intentarlo en un momento."
    : "OpenRouter rechazó la petición.";
}

/**
 * Which key a call may use. A call inside a company (explicit scope, or the signed-in person's current company) uses
 * only that company's key; only work explicitly marked as platform work (no company at all) may use platform keys.
 * Anything else is refused: no company ever falls back to the platform (D5, CA6).
 */
export function aiRoute(i: {
  scopeOrgId?: string | null;
  platform?: boolean;
  requestOrgId?: string | null;
}): { kind: "company"; orgId: string } | { kind: "platform" } | { kind: "none" } {
  if (i.scopeOrgId) return { kind: "company", orgId: i.scopeOrgId };
  if (i.platform) return { kind: "platform" };
  if (i.requestOrgId) return { kind: "company", orgId: i.requestOrgId };
  return { kind: "none" };
}

/** Whether the company can use AI now, and the line that says why not (for the onboarding and Conexiones). */
export function aiReadiness(s: { configured: boolean; status: string | null } | null | undefined) {
  if (!s?.configured) return { ok: false, reason: AI_KEY_MESSAGES.missing };
  if (s.status === "invalid") return { ok: false, reason: AI_KEY_MESSAGES.invalid };
  if (s.status === "no_credit") return { ok: false, reason: AI_KEY_MESSAGES.no_credit };
  return { ok: true, reason: null };
}

/** Removes any occurrence of the key from a text (defence for messages built from provider answers). */
export function redactKey(text: string, key: string | null | undefined): string {
  if (!key || key.length < 8) return text;
  return text.split(key).join("[clave oculta]");
}

/** Copy of the onboarding step before the reading (D5). The cost is an estimate, said as such. */
export const AI_KEY_STEP = {
  title: "Conecta tu IA",
  what: "Nokko usa IA para leer tus fuentes y proponerte la estrategia. La paga tu empresa con su propia clave de OpenRouter: una sola clave sirve para todos los modelos (Gemini, Claude, GPT).",
  where: "Créala en openrouter.ai → Keys, cárgale saldo y pégala aquí.",
  cost: "Una lectura del onboarding suele costar entre 0,05 y 0,30 US$ de IA según la profundidad y tus documentos.",
  safe: "La guardamos cifrada. Nunca vuelve a tu navegador ni a nadie del equipo: solo la usa el servidor para las tareas de IA de tu empresa.",
  owner: "Solo el Owner de la empresa puede cargarla, cambiarla o borrarla.",
} as const;
