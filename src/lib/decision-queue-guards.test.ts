// Source guards of the one queue (specs/cola-unica S12, S16, CA4, CA10, CA11, CA14; scenarios T13, T18, T20, T22).
// T2 «the pilot does not re-propose a cancelled step» is the index test of autopilot-threshold.pg.test.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUEUE_REFRESH_MS } from "@/hooks/use-decision-queue";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const sources = walk("src").filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("routeTree.gen.ts"),
);
const read = (f: string) => readFileSync(f, "utf8");
/** Comments out of the way: a call named in a comment is not a call. */
const code = (f: string) =>
  read(f)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const QUEUE_FILES = [
  ...sources.filter((f) => f.startsWith(path.join("src", "components", "queue"))),
  "src/lib/decision-queue.ts",
  "src/lib/decision-queue-data.ts",
  "src/hooks/use-decision-queue.ts",
  "src/routes/_authenticated/inbox.tsx",
  "src/routes/_authenticated/approvals.tsx",
  "src/components/agent-queue.tsx",
  "src/components/agent.tsx",
  "src/components/strategy-execute.tsx",
  "src/components/suggestions.tsx",
  "src/components/home/queue-summary.tsx",
  "src/components/home/today-inbox.tsx",
  "src/components/home/home-cards.tsx",
  "src/lib/home-cards.ts",
  "src/components/briefing.tsx",
];

describe("the browser never decides (S12, CA11)", () => {
  it.each(QUEUE_FILES)("%s writes none of the queue tables by itself", (file) => {
    const s = code(file);
    for (const table of ["suggestions", "agent_pending_actions", "strategy_changes", "deals"])
      expect(s).not.toMatch(
        new RegExp(`from\\("${table}"\\)\\s*\\.(update|insert|upsert|delete)\\(`),
      );
    // «Proponer cambio» of /approvals inserts a proposal; nothing updates or removes one.
    expect(s).not.toMatch(/from\("approvals"\)\s*\.(update|upsert|delete)\(/);
  });
});

describe("only the queue and the chat have decision buttons (CA4, CA14, CA17)", () => {
  const DECIDERS =
    /\b(decideSuggestion|decideAgentAction|decideApprovalNow|applyStrategyChange|rejectStrategyChange|doneByHandStrategyChange)\b/;
  it("the screens that call a decider are the known ones", () => {
    const users = sources
      .filter((f) => f.startsWith("src/components") || f.startsWith("src/routes/_authenticated"))
      .filter((f) => DECIDERS.test(code(f)))
      .sort();
    expect(users).toEqual([
      "src/components/agent.tsx", // what the agent proposed in the chat (D12)
      "src/components/queue/use-queue-decisions.ts",
      "src/components/strategy-execute.tsx", // the form of «Abrir y completar»
      "src/components/suggestion-board.tsx", // the «Equipo» tab of Sugerencias
    ]);
  });
});

describe("Telegram and refresh (S7, S9, S16, CA6)", () => {
  it("the bot decides suggestions and agent actions, never approvals nor strategy changes", () => {
    const s = code("src/routes/api/public/telegram/webhook.ts");
    expect(s).toContain("decidePending");
    expect(s).toContain("decideSuggestionCore");
    expect(s).not.toMatch(/decideApproval|decide_approval|StrategyChange|applyChange/);
  });
  it("the queue asks again on focus and every 30 s", () => {
    expect(QUEUE_REFRESH_MS).toBe(30_000);
    expect(read("src/hooks/use-decision-queue.ts")).toContain('refetchOnWindowFocus: "always"');
  });
});

describe("no old names in visible text (CA10)", () => {
  it("nothing says «Pendientes del agente» or writes «gasta ia»", () => {
    const bad = sources.filter((f) => /Pendientes del agente|gasta ia[ "·`]/.test(code(f)));
    expect(bad).toEqual([]);
  });
  it("the queue is never called «Bandeja»", () => {
    for (const f of QUEUE_FILES) expect(code(f), f).not.toMatch(/\bBandeja\b/);
  });
});

describe("one number everywhere (CA5, T3)", () => {
  it.each([
    "src/routes/_authenticated/route.tsx",
    "src/routes/_authenticated/home.tsx",
    "src/lib/home-cards.ts",
    "src/routes/_authenticated/inbox.tsx",
    "src/components/briefing.tsx",
    "src/components/agent-queue.tsx",
    "src/components/home/queue-summary.tsx",
    "src/lib/daily-email.server.ts",
    "src/lib/agent/tools/core-read.ts",
  ])("%s counts with queueCount, not by its own", (file) => {
    const s = code(file);
    expect(s).toMatch(/\bqueueCount\(/);
    expect(s).not.toMatch(/\b(queue|data|q)\??\.items\??\.length\b/);
  });
});
