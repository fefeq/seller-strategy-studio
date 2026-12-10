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
