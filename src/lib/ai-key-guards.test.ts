// @vitest-environment node
// specs/onboarding-v3 D5–D6, CA6–CA8: a company's AI calls use only its own key, never the platform's; without a key no
// call goes out; a bad key or no credit says what to do; the key never reaches a log, a thrown error, a returned value
// or a module outside the server. Real ask() and real ai-key.server with a fake admin client, a fake sealer and a
// stubbed fetch. Fictitious keys only.
import { inspect } from "node:util";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const COMPANY_KEY = "sk-or-v1-" + "c".repeat(64);
const PLATFORM_KEY = "sk-or-v1-" + "p".repeat(64);
const h = vi.hoisted(() => ({
  row: null as null | { key_sealed: string; status: string },
  updates: [] as Record<string, unknown>[],
  upserts: [] as Record<string, unknown>[],
}));

vi.mock("@/integrations/supabase/client.server", () => {
  const table = {
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: h.row, error: null }) }) }),
    update: (v: Record<string, unknown>) => ({
      eq: async () => {
        h.updates.push(v);
        return { error: null };
      },
    }),
    upsert: async (v: Record<string, unknown>) => {
      h.upserts.push(v);
      return { error: null };
    },
    delete: () => ({ eq: async () => ({ error: null }) }),
  };
  return { supabaseAdmin: { from: () => table } };
});
vi.mock("@/lib/secret-box.server", () => ({
  seal: async (plain: string) => `v1:sealed:${plain.length}`,
  open: async (sealed: string) =>
    sealed === "v1:good" ? COMPANY_KEY : Promise.reject(new Error()),
}));

import { ask } from "@/lib/ai-gateway";
import { AI_KEY_MESSAGES, AiKeyError } from "@/lib/ai-key";
import { saveCompanyKey, withCompanyAi, withPlatformAi } from "@/lib/ai-key.server";

const logs: unknown[][] = [];
const calls: { url: string; auth: string }[] = [];
function stubFetch(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (u: unknown, init?: RequestInit) => {
      calls.push({
        url: String(u),
        auth: String((init?.headers as Record<string, string> | undefined)?.Authorization ?? ""),
      });
      return new Response(JSON.stringify(body), { status });
    }),
  );
}
const everything = (xs: unknown[]) =>
  xs.map((x) => `${inspect(x, { depth: null, showHidden: true })}\n${safeJson(x)}`).join("\n");
const safeJson = (x: unknown) => {
  try {
    return JSON.stringify(x) ?? "";
  } catch {
    return "";
  }
};

beforeEach(() => {
  h.row = { key_sealed: "v1:good", status: "ok" };
  h.updates.length = 0;
  h.upserts.length = 0;
  logs.length = 0;
  calls.length = 0;
  for (const m of ["error", "warn", "log", "info", "debug", "trace"] as const)
    vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a));
  vi.stubEnv("OPENROUTER_API_KEY", PLATFORM_KEY);
  vi.stubEnv("GEMINI_API_KEY", "platform-gemini-not-a-key");
  vi.stubEnv("LOVABLE_API_KEY", "platform-lovable-not-a-key");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("company AI calls (CA6)", () => {
  it("use only the company's own key, never a platform key or another provider", async () => {
    stubFetch(200, { choices: [{ message: { content: "hola" } }] });
    expect(await withCompanyAi("org-A", () => ask("s", "u"))).toBe("hola");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toContain("openrouter.ai");
    expect(calls[0]!.auth).toBe(`Bearer ${COMPANY_KEY}`);
    expect(everything(logs)).not.toContain(COMPANY_KEY);
  });

  it("without a key nothing goes out and the person reads how to get one", async () => {
    h.row = null;
    stubFetch(200, {});
    const e = await withCompanyAi("org-A", () => ask("s", "u")).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(AiKeyError);
    expect((e as Error).message).toBe(AI_KEY_MESSAGES.missing);
    expect(calls).toHaveLength(0);
  });

  it("a call with no company and no platform mark is refused, with no network call", async () => {
    stubFetch(200, {});
    await expect(ask("s", "u")).rejects.toThrow(AI_KEY_MESSAGES.no_company);
    expect(calls).toHaveLength(0);
  });

  it("only work marked as platform work may use the platform keys", async () => {
    stubFetch(200, { choices: [{ message: { content: "ok" } }] });
    await withPlatformAi(() => ask("s", "u"));
    expect(calls[0]!.auth).toBe(`Bearer ${PLATFORM_KEY}`);
  });
});

describe("bad key or no credit (CA8)", () => {
  it.each([
    [402, "no_credit"],
    [401, "invalid"],
  ] as const)(
    "HTTP %i: Spanish message with the action, status stored, key nowhere",
    async (status, stored) => {
      stubFetch(status, { error: { message: `echo ${COMPANY_KEY}`, code: status } });
      const e = await withCompanyAi("org-A", () => ask("s", "u")).catch((x: unknown) => x);
      expect((e as Error).message).toBe(AI_KEY_MESSAGES[stored]);
      expect((e as Error).message).not.toMatch(/OPENROUTER_|secreto/);
      expect(h.updates.map((u) => u["status"])).toEqual([stored]);
      expect(everything([e])).not.toContain(COMPANY_KEY);
      expect(everything(logs)).not.toContain(COMPANY_KEY);
    },
  );

  it("a key stored as invalid is not even tried", async () => {
    h.row = { key_sealed: "v1:good", status: "invalid" };
    stubFetch(200, {});
    await expect(withCompanyAi("org-A", () => ask("s", "u"))).rejects.toThrow(
      AI_KEY_MESSAGES.invalid,
    );
    expect(calls).toHaveLength(0);
  });
});

describe("saving the key (CA7)", () => {
  it("refuses anything that is not an OpenRouter key before calling out", async () => {
    stubFetch(200, {});
    await expect(saveCompanyKey(null, "org-A", "u1", "sk-ant-xxxx")).rejects.toThrow(/sk-or-/);
    expect(calls).toHaveLength(0);
  });

  it("does not store a key OpenRouter rejects or one without credit", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    stubFetch(401, {});
    await expect(saveCompanyKey(supabaseAdmin, "org-A", "u1", COMPANY_KEY)).rejects.toThrow(
      /no reconoce/,
    );
    stubFetch(200, { data: { limit_remaining: 0 } });
    await expect(saveCompanyKey(supabaseAdmin, "org-A", "u1", COMPANY_KEY)).rejects.toThrow(
      /saldo/,
    );
    expect(h.upserts).toHaveLength(0);
  });

  it("stores it sealed and returns only the state", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    stubFetch(200, { data: { limit_remaining: null } });
    const r = await saveCompanyKey(supabaseAdmin, "org-A", "u1", `  ${COMPANY_KEY}\n`);
    expect(r).toEqual({ status: "ok", checkedAt: expect.any(String) });
    expect(everything([r])).not.toContain(COMPANY_KEY);
    expect(h.upserts).toHaveLength(1);
    expect(everything(h.upserts)).not.toContain(COMPANY_KEY);
    expect(h.upserts[0]!["key_sealed"]).toMatch(/^v1:/);
    expect(everything(logs)).not.toContain(COMPANY_KEY);
  });
});

/** Every non-test source file under src. */
function sources(dir = "src"): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("where the key can travel (CA7: browser, logs, Inngest, MCP)", () => {
  const all = sources().map((p) => ({ p: p.replaceAll("\\", "/"), s: readFileSync(p, "utf8") }));

  it("only server modules open the key: ai-gateway, the agent, the measured play call and the key functions", () => {
    const users = all
      .filter((f) => /ai-key\.server"|resolveAiRoute\(|aiCredential\(/.test(f.s))
      .map((f) => f.p)
      .filter((p) => p !== "src/lib/ai-key.server.ts")
      .sort();
    expect(users).toEqual([
      "src/lib/agent/agent.server.ts",
      "src/lib/ai-gateway.ts",
      "src/lib/ai-key.functions.ts",
      "src/lib/background.functions.ts",
      "src/lib/jev.server.ts",
      "src/lib/plays/custom/measured-ai.server.ts",
    ]);
  });

  it("the key module never logs, and the key functions return only the state", () => {
    const server = readFileSync("src/lib/ai-key.server.ts", "utf8");
    expect(server).not.toMatch(/console\./);
    const fns = readFileSync("src/lib/ai-key.functions.ts", "utf8");
    // They never open the sealed key; what saving returns is tested above (state only).
    expect(fns).not.toMatch(/secret-box|aiCredential|\bopen\(/);
  });

  it("no component, route or MCP module imports the key module", () => {
    const leaks = all.filter(
      (f) => /^src\/(components|routes|hooks|lib\/mcp)\//.test(f.p) && /ai-key\.server"/.test(f.s),
    );
    expect(leaks.map((f) => f.p)).toEqual([]);
  });

  it("no person-facing AI message names an operator secret (D6)", async () => {
    const { openrouterErrorMessage } = await import("@/lib/ai-gateway");
    for (const s of [0, 400, 401, 402, 403, 404, 429, 500])
      expect(openrouterErrorMessage(s)).not.toMatch(/OPENROUTER_|secreto/);
  });
});
