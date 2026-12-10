import { afterEach, describe, expect, it, vi } from "vitest";
import { aiUsage } from "@/test/ai-usage-stub";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fakeDb } from "@/test/fake-db";
import { ask } from "@/lib/ai-gateway";
import { shouldFallBack } from "@/lib/gemini";
import { completeAccount, findIcpCompanies, findKeyPeople } from "@/lib/orchestrator/runner";

// G-002, CA2: an Apollo timeout never moves on to Clay and is logged as «sin dato»; no outgoing call is left
// without a deadline; a network error never repeats an AI call on another provider.

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Apollo hangs past its deadline; every other host is recorded. */
function stubSlowApollo() {
  const urls: string[] = [];
  const deadline = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL | string) => {
      urls.push(String(url));
      if (String(url).includes("/apollo/")) {
        deadline.abort();
        throw new DOMException("timeout", "TimeoutError");
      }
      return new Response("{}", { status: 200 });
    }),
  );
  for (const k of ["LOVABLE_API_KEY", "APOLLO_API_KEY", "CLAY_API_KEY", "FIRECRAWL_API_KEY"])
    vi.stubEnv(k, "test");
  return urls;
}

const account = { id: "acc-1", org_id: "o1", name: "Cuenta Sintética", domain: "example.invalid" };
const ctx = (db: never) => ({ db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "EUR" });

describe("an Apollo timeout stops the chain (D2)", () => {
  const cases: [string, string, (db: never) => Promise<unknown>][] = [
    ["completeAccount", "enrich_account", (db) => completeAccount(ctx(db), "acc-1")],
    ["findKeyPeople", "find_stakeholders", (db) => findKeyPeople(ctx(db), { accountId: "acc-1" })],
    [
      "findIcpCompanies",
      "icp_companies",
      (db) => findIcpCompanies(ctx(db), { query: { keywords: ["software"] } }),
    ],
  ];
  for (const [name, need, run] of cases)
    it(`${name}: no other provider is called and the call is logged as unknown`, async () => {
      const urls = stubSlowApollo();
      const { db, tables } = fakeDb({ accounts: [account] });
      await expect(run(db)).rejects.toMatchObject({ code: "APOLLO_TIMEOUT" });
      expect(urls.filter((u) => !u.includes("/apollo/"))).toEqual([]);
      expect(tables.integration_usage).toEqual([
        expect.objectContaining({
          service: "apollo",
          need,
          cost: null,
          cost_kind: "unknown",
        }),
      ]);
    });
});

describe("a network error does not repeat the call elsewhere", () => {
  it("status 0 is not a fall-back status", () => {
    expect(shouldFallBack(0)).toBe(false);
  });
  it("OpenRouter failing on the network never reaches Gemini", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "o");
    vi.stubEnv("GEMINI_API_KEY", "g");
    const fetch = vi.fn(async () => {
      throw new TypeError("socket hang up");
    });
    vi.stubGlobal("fetch", fetch);
    await expect(ask("s", "u", { usage: aiUsage() })).rejects.toThrow("OpenRouter no respondió");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });

/** The text of each call to `fetch(` / `fetchImpl(`, up to its closing parenthesis. */
function fetchCalls(code: string): string[] {
  return [...code.matchAll(/(?<![.\w])(?:fetch|fetchImpl)\(/g)].map((m) => {
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < code.length; i++) {
      if (code[i] === "(") depth++;
      if (code[i] === ")" && --depth === 0) break;
    }
    return code.slice(m.index, i + 1);
  });
}

// These only forward a request whose deadline is already set: the AI SDK's (streamText abortSignal, checked
// below) and askPinned's (the reply classification wrapper only rewrites its body).
const FORWARDERS = [
  "src/lib/agent/agent.server.ts",
  "src/lib/agent/run-id.ts",
  "src/lib/reply-inbox/classification-provider.server.ts",
];

const hasDeadline = (call: string) =>
  /\bsignal\b/.test(call) && !/\bsignal\s*:\s*(?:undefined|null)\b/.test(call);

describe("no outgoing call without a deadline (source guard)", () => {
  it("the guard refuses a signal that is not one", () => {
    expect(hasDeadline("fetch(url, { signal: undefined })")).toBe(false);
    expect(hasDeadline("fetch(url, { signal: null })")).toBe(false);
    expect(hasDeadline("fetch(url, { signal: AbortSignal.timeout(1) })")).toBe(true);
  });
  it("every fetch in src/lib and src/routes carries a signal", () => {
    const files = [...sources("src/lib"), ...sources("src/routes")];
    const missing = files
      .filter((f) => !FORWARDERS.includes(f))
      .flatMap((f) =>
        fetchCalls(readFileSync(f, "utf8"))
          .filter((c) => !hasDeadline(c))
          .map((c) => `${f}: ${c.slice(0, 80)}`),
      );
    expect(missing).toEqual([]);
  });
  it("the chat agent puts a deadline on its stream", () => {
    expect(readFileSync("src/lib/agent/agent.server.ts", "utf8")).toMatch(
      /abortSignal: agentSignal\(opts\.signal\)/,
    );
  });
});
