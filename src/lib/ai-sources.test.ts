// @vitest-environment node
// tope-ia-usd CA2: no path to an AI provider without its spend record. A new file that talks to a provider, or a new
// caller of a function that records somewhere else, fails here and has to say where its cost is saved.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === "test" ? [] : sources(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
const files = sources(SRC).map((p) => ({
  path: relative(SRC, p).replaceAll("\\", "/"),
  code: readFileSync(p, "utf8"),
}));
const where = (pattern: RegExp) =>
  files
    .filter((f) => pattern.test(f.code))
    .map((f) => f.path)
    .sort();

/** Who talks to a model provider, and the record each one leaves. */
const PROVIDER_PATHS: Record<string, RegExp> = {
  "lib/ai-gateway.ts": /logAiCall\(/,
  "lib/jev.server.ts": /logAiCall\(/,
  "lib/agent/agent.server.ts": /meteredFetch\(/,
  // Records elsewhere (D2): inbox_reply_receipts and custom_play_costs. Their callers are fixed below.
  "lib/ai-pinned.ts": /costUsd/,
  "lib/plays/custom/measured-ai.server.ts": /playCost/,
};

describe("every path to an AI provider records its cost (CA2)", () => {
  it("only the known files reach a provider, and each one records", () => {
    const reaching = where(
      /\$\{(OPENROUTER_BASE|GEMINI_BASE)\}|baseURL: (OPENROUTER_BASE|GEMINI_OPENAI_BASE)|ai\.gateway\.lovable\.dev|generativelanguage\.googleapis|openrouter\.ai\/api\/v1\/(chat|responses|messages)|api\.(openai|anthropic)\.com/,
      // gemini.ts only declares the base URLs; gtm-lab/eval is the offline evaluation run from scripts/ (next test).
    ).filter((p) => p !== "lib/gemini.ts" && !p.startsWith("lib/gtm-lab/eval/"));
    expect(reaching).toEqual(Object.keys(PROVIDER_PATHS).sort());
    for (const f of files.filter((x) => PROVIDER_PATHS[x.path]))
      expect(f.code, f.path).toMatch(PROVIDER_PATHS[f.path]!);
  });

  it("the offline evaluation is not part of the app", () => {
    const importers = where(/from "(@\/lib\/gtm-lab\/eval\/|[./]+\/eval\/)/);
    expect(importers.filter((p) => !p.startsWith("lib/gtm-lab/"))).toEqual([]);
  });

  // G6: not only the file records, every call in it does. A new call site changes a count here and needs its branch
  // tests (ai-usage.test.ts, agent-usage.test.ts, measured-ai.test.ts).
  const code = (path: string) => files.find((f) => f.path === path)!.code;
  const REACH = /\$\{(OPENROUTER_BASE|GEMINI_BASE)\}|ai\.gateway\.lovable\.dev\/v1\//g;

  it.each([
    ["lib/ai-gateway.ts", 3],
    ["lib/jev.server.ts", 1],
  ])("%s: each function that calls a provider records it", (path, calls) => {
    const functions = code(path).split(/^(?=(?:export )?(?:async )?function )/m);
    const calling = functions.filter((f) => f.match(REACH));
    expect(calling).toHaveLength(calls);
    for (const f of calling) {
      expect(f.match(REACH)).toHaveLength(1);
      expect(f).toContain("logAiCall(");
    }
  });

  it("the chat agent: every SDK client gets a metered fetch, and nothing else calls out", () => {
    const agent = code("lib/agent/agent.server.ts");
    const clients = agent.split("createOpenAI({").slice(1);
    expect(clients).toHaveLength(3);
    for (const c of clients) {
      const options = c.slice(0, c.indexOf("model = provider."));
      expect(options).toMatch(/\bsend\(|fetch: metered/);
      expect(options).not.toMatch(/(?<![.\w])fetch\(/);
    }
    expect(agent).toContain("const send = meteredFetch(");
    expect(agent).toContain("const metered = meteredFetch(");
    // The one bare fetch is the base of the metered one.
    expect(agent.match(/(?<![.\w])fetch\(/g)).toHaveLength(1);
  });

  it.each([
    ["lib/ai-pinned.ts", /\bfetchImpl\(/g],
    ["lib/plays/custom/measured-ai.server.ts", /\bfetcher\(/g],
  ])("%s makes one call, recorded by its caller", (path, call) => {
    expect(code(path).match(call)).toHaveLength(1);
  });

  it("only the inbox and custom plays use the calls recorded outside the ledger", () => {
    expect(where(/import \{[^}]*\baskPinned\b[^}]*\} from/)).toEqual([
      "lib/reply-inbox/classification-provider.server.ts",
    ]);
    expect(where(/import \{[^}]*\bselectSignals\b[^}]*\} from/)).toEqual([
      "lib/plays/custom/adapters.server.ts",
    ]);
    expect(where(/import \{[^}]*\baskOwn\b[^}]*\} from/)).toEqual(["lib/jev.server.ts"]);
  });

  it("every ask() must say whose call it is (the type refuses it otherwise)", () => {
    const gateway = files.find((f) => f.path === "lib/ai-gateway.ts")!.code;
    expect(gateway).toMatch(/export type TrackedAskOpts = AskOpts & \{ usage: AiUsage \};/);
    expect(gateway).toMatch(/export async function ask\([^)]*opts: TrackedAskOpts\)/);
  });
});
