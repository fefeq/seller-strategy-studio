// specs/onboarding-v3 D5–D6, CA6–CA8: rules of the company's own AI key. Fictitious keys only.
import { describe, expect, it } from "vitest";
import {
  AI_KEY_MESSAGES,
  AiKeyError,
  aiReadiness,
  aiRoute,
  companyAiErrorMessage,
  keyCheckStatus,
  looksLikeOpenRouterKey,
  redactKey,
  statusFromCall,
} from "./ai-key";

const FAKE = "sk-or-v1-" + "a".repeat(64);

describe("looksLikeOpenRouterKey", () => {
  it("accepts an OpenRouter key and rejects anything else before calling out", () => {
    expect(looksLikeOpenRouterKey(FAKE)).toBe(true);
    expect(looksLikeOpenRouterKey(`  ${FAKE}\n`)).toBe(true);
    expect(looksLikeOpenRouterKey("sk-ant-api03-xxxxxxxxxxxxxxxxxxxxxxxx")).toBe(false);
    expect(looksLikeOpenRouterKey("sk-or-v1-short")).toBe(false);
    expect(looksLikeOpenRouterKey("")).toBe(false);
  });
});

describe("key check and failed calls (CA8)", () => {
  it("maps the free check to a stored status", () => {
    expect(keyCheckStatus(200, { data: { limit_remaining: null } })).toBe("ok");
    expect(keyCheckStatus(200, { data: { limit_remaining: 3.2 } })).toBe("ok");
    expect(keyCheckStatus(200, { data: { limit_remaining: 0 } })).toBe("no_credit");
    expect(keyCheckStatus(401, null)).toBe("invalid");
    expect(keyCheckStatus(402, null)).toBe("no_credit");
    expect(keyCheckStatus(503, null)).toBe("unreachable");
  });
  it("a failed call says what to do in Spanish and never names an operator secret", () => {
    for (const s of [0, 400, 401, 402, 403, 404, 429, 500, 502]) {
      const m = companyAiErrorMessage(s);
      expect(m).not.toMatch(/OPENROUTER_API_KEY|OPENROUTER_MODEL|secreto/);
      expect(m.length).toBeGreaterThan(10);
    }
    expect(companyAiErrorMessage(402)).toMatch(/no tiene saldo: recárgala/);
    expect(companyAiErrorMessage(401)).toMatch(/no es válida/);
    expect(statusFromCall(429)).toBeNull();
    for (const m of Object.values(AI_KEY_MESSAGES)) expect(m).not.toMatch(/OPENROUTER_|secreto/);
  });
  it("the error carries only a code and the message", () => {
    const e = new AiKeyError("missing");
    expect(e.message).toBe(AI_KEY_MESSAGES.missing);
    expect(JSON.stringify({ ...e })).toBe('{"code":"missing","name":"AiKeyError"}');
  });
});

describe("aiRoute (CA6: no platform key for a company)", () => {
  it("a company call uses only that company; platform keys only for work marked as platform", () => {
    expect(aiRoute({ scopeOrgId: "A" })).toEqual({ kind: "company", orgId: "A" });
    expect(aiRoute({ scopeOrgId: "A", platform: true, requestOrgId: "B" })).toEqual({
      kind: "company",
      orgId: "A",
    });
    expect(aiRoute({ platform: true, requestOrgId: "B" })).toEqual({ kind: "platform" });
    expect(aiRoute({ requestOrgId: "B" })).toEqual({ kind: "company", orgId: "B" });
    expect(aiRoute({})).toEqual({ kind: "none" });
  });
});

describe("aiReadiness", () => {
  it("only a configured key in good state lets the reading start", () => {
    expect(aiReadiness(null)).toEqual({ ok: false, reason: AI_KEY_MESSAGES.missing });
    expect(aiReadiness({ configured: true, status: "no_credit" }).ok).toBe(false);
    expect(aiReadiness({ configured: true, status: "invalid" }).ok).toBe(false);
    expect(aiReadiness({ configured: true, status: "ok" })).toEqual({ ok: true, reason: null });
  });
});

describe("redactKey", () => {
  it("never lets the key through a text", () => {
    expect(redactKey(`fallo con ${FAKE} hoy`, FAKE)).toBe("fallo con [clave oculta] hoy");
    expect(redactKey("nada", null)).toBe("nada");
  });
});
