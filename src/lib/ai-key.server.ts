// onboarding-v3 D5 (server only): which OpenRouter key an AI call uses. Every call for a company uses that company's
// own key, opened here from org_ai_keys with the service role; there is no fall back to the platform keys. The company
// comes from an explicit scope (background jobs, Inngest, cron loops, the agent, MCP, Telegram: withCompanyAi) or, for a
// server function, from the signed-in person's current company (their bearer token, checked by the database). Work with
// no company at all may use the platform keys only when wrapped in withPlatformAi; anything else is refused.
//
// The key never leaves this module except inside the Authorization header of the OpenRouter request: it is not
// returned, logged, stored in Inngest step outputs or sent to MCP. Errors carry only a code and a Spanish message.
import { AsyncLocalStorage } from "node:async_hooks";
import { createServerOnlyFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import {
  AI_KEY_MESSAGES,
  AiKeyError,
  aiRoute,
  keyCheckStatus,
  looksLikeOpenRouterKey,
  type AiKeyStatus,
} from "@/lib/ai-key";

type Scope = { orgId: string | null; platform: boolean; key?: Promise<string> };
const scope = new AsyncLocalStorage<Scope>();

/** Runs fn so that every AI call inside it (including background work it starts) uses this company's key. */
export function withCompanyAi<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
  const cur = scope.getStore();
  if (cur?.orgId === orgId) return fn();
  return scope.run({ orgId, platform: false }, fn);
}

/** Marks work that belongs to no company (none exists today): only then may the platform keys be used. */
export function withPlatformAi<T>(fn: () => Promise<T>): Promise<T> {
  return scope.run({ orgId: null, platform: true }, fn);
}

/** The Authorization header of the current request. Server-only (compiled out of any client bundle). */
const requestAuthorization = createServerOnlyFn(
  () => getRequest()?.headers.get("authorization") ?? "",
);

/** The company of the signed-in caller of this request (server functions), or null. The database checks the token. */
async function requestOrgId(): Promise<string | null> {
  let token: string | null = null;
  try {
    const auth = requestAuthorization();
    token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  } catch {
    return null; // not inside a request (job, test)
  }
  if (!token || token.split(".").length !== 3) return null;
  const url = process.env["SUPABASE_URL"];
  const anon = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !anon) return null;
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const org = await db.rpc("current_org");
  if (org.error || typeof org.data !== "string" || !org.data) return null;
  // current_org() is the person's own choice: they must still be a member, or another company would pay.
  const member = await db.rpc("is_org_member", { _org: org.data });
  return member.error || member.data !== true ? null : org.data;
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Opens the company's sealed key. Missing or unusable keys throw the person-facing AiKeyError. */
async function openCompanyKey(orgId: string): Promise<string> {
  const db = await admin();
  // Narrow cast: org_ai_keys is migration 0112 and is not in the generated types until Lovable regenerates them.
  const { data, error } = await (db as unknown as AiKeysDb)
    .from("org_ai_keys")
    .select("key_sealed,status")
    .eq("org_id", orgId)
    .maybeSingle();
  if (error || !data) throw new AiKeyError("missing");
  if (data.status === "invalid") throw new AiKeyError("invalid");
  const { open } = await import("@/lib/secret-box.server");
  try {
    return await open(data.key_sealed);
  } catch {
    throw new AiKeyError("invalid");
  }
}

/** Refuses (AiKeyError, Spanish) when the company has no usable key: the reading never starts without one. */
export async function assertCompanyAiReady(orgId: string): Promise<void> {
  await openCompanyKey(orgId);
}

export type AiCredential = { kind: "company"; orgId: string; key: string } | { kind: "platform" };

/** The key the current AI call must use. Throws AiKeyError when it may not run. */
export async function aiCredential(): Promise<AiCredential> {
  const s = scope.getStore();
  const route = aiRoute({
    scopeOrgId: s?.orgId ?? null,
    platform: s?.platform ?? false,
    requestOrgId: s?.orgId || s?.platform ? null : await requestOrgId(),
  });
  if (route.kind === "none") throw new AiKeyError("no_company");
  if (route.kind === "platform") return route;
  // One open per scope: the jobs make many calls in a row.
  if (s && s.orgId === route.orgId) {
    s.key ??= openCompanyKey(route.orgId);
    s.key.catch(() => {
      if (s.key) s.key = undefined;
    });
    return { kind: "company", orgId: route.orgId, key: await s.key };
  }
  return { kind: "company", orgId: route.orgId, key: await openCompanyKey(route.orgId) };
}

/** A call with the company key revealed a bad key or no credit: store it so screens and the onboarding say so. */
export async function markCompanyKey(orgId: string, status: AiKeyStatus): Promise<void> {
  try {
    const db = await admin();
    await (db as unknown as AiKeysDb)
      .from("org_ai_keys")
      .update({ status, checked_at: new Date().toISOString() })
      .eq("org_id", orgId);
  } catch {
    // the status is informative; the call already failed with its own message
  }
}

/** Checks a key with OpenRouter's free key endpoint (no model call, no spend). */
export async function checkOpenRouterKey(
  key: string,
  fetchImpl: typeof fetch = fetch,
): Promise<AiKeyStatus | "unreachable"> {
  try {
    const res = await fetchImpl("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
    });
    const body: unknown = await res.json().catch(() => null);
    return keyCheckStatus(res.status, body);
  } catch {
    return "unreachable";
  }
}

const SAVE_REFUSED: Record<"format" | "invalid" | "no_credit" | "unreachable", string> = {
  format:
    "Eso no parece una clave de OpenRouter: empieza por «sk-or-». Cópiala de openrouter.ai → Keys.",
  invalid:
    "OpenRouter no reconoce esta clave. Revisa que la copiaste entera y que no está revocada.",
  no_credit: AI_KEY_MESSAGES.no_credit.replace("La clave de IA de tu empresa", "Esta clave"),
  unreachable:
    "No pude comprobar la clave con OpenRouter ahora mismo. No la guardé; vuelve a intentarlo en un momento.",
};

/**
 * Owner only (checked by the caller): checks the key with OpenRouter, seals it and stores it for the company. Returns
 * only the state, never the key. A key that does not work is not stored (D5: validated when saving).
 */
export async function saveCompanyKey(
  db: unknown,
  orgId: string,
  userId: string,
  raw: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ status: AiKeyStatus; checkedAt: string }> {
  const key = raw.trim();
  if (!looksLikeOpenRouterKey(key)) throw new Error(SAVE_REFUSED.format);
  const checked = await checkOpenRouterKey(key, fetchImpl);
  if (checked !== "ok") throw new Error(SAVE_REFUSED[checked]);
  const { seal } = await import("@/lib/secret-box.server");
  const now = new Date().toISOString();
  const row = {
    org_id: orgId,
    provider: "openrouter",
    key_sealed: await seal(key),
    status: "ok" as const,
    checked_at: now,
    set_by: userId,
    set_at: now,
    updated_at: now,
  };
  const { error } = await (db as AiKeysWriteDb).from("org_ai_keys").upsert(row, {
    onConflict: "org_id",
  });
  if (error) throw new Error("No pude guardar la clave. Vuelve a intentarlo en un momento.");
  return { status: "ok", checkedAt: now };
}

/** Owner only (checked by the caller): removes the company's key. The company's AI stops until a new one is saved. */
export async function deleteCompanyKey(db: unknown, orgId: string): Promise<void> {
  const { error } = await (db as AiKeysWriteDb).from("org_ai_keys").delete().eq("org_id", orgId);
  if (error) throw new Error("No pude borrar la clave. Vuelve a intentarlo en un momento.");
}

/** Write surface of org_ai_keys (narrow cast: migration 0112 is not in the generated types yet). */
type AiKeysWriteDb = {
  from(t: "org_ai_keys"): {
    upsert(v: Record<string, string>, o: { onConflict: string }): PromiseLike<{ error: unknown }>;
    delete(): { eq(k: "org_id", v: string): PromiseLike<{ error: unknown }> };
  };
};

/** The minimal typed surface of org_ai_keys used here (see the narrow cast above). */
type AiKeysDb = {
  from(t: "org_ai_keys"): {
    select(c: string): {
      eq(
        k: "org_id",
        v: string,
      ): {
        maybeSingle(): Promise<{
          data: { key_sealed: string; status: string } | null;
          error: unknown;
        }>;
      };
    };
    update(v: { status: AiKeyStatus; checked_at: string }): {
      eq(k: "org_id", v: string): Promise<{ error: unknown }>;
    };
  };
};
