// O-001 / ADR-001: the server writers that run with the user's session check membership and role with it, and only then write
// suggestions through trustedSuggestionsDb(). Fake clients, no database; companies and people are fictitious.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolCtx } from "@/lib/agent/tools";

const h = vi.hoisted(() => ({
  trusted: { name: "trusted-db" },
  writer: vi.fn(),
  maintain: vi.fn(async () => ({ detected: 0 })),
  weekly: vi.fn(async () => ({ title: "Informe" })),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (d: unknown) => d;
    const b = {
      middleware: () => b,
      inputValidator: (v: (d: unknown) => unknown) => ((validate = v), b),
      handler:
        (run: (a: unknown) => unknown) =>
        (opts: { data?: unknown; context?: unknown } = {}) =>
          run({ data: validate(opts.data), context: opts.context }),
    };
    return b;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/suggestions-writer.server", () => ({ trustedSuggestionsDb: h.writer }));
vi.mock("@/lib/inngest/tasks.server", () => ({ maintainSuggestions: h.maintain }));
vi.mock("@/lib/weekly-report.server", () => ({ saveWeeklyReportNow: h.weekly }));

import { decidePending, refreshSuggestions } from "@/lib/agent.functions";
import { generateWeeklyReport } from "@/lib/weekly-report.functions";

type Call = (opts: { data?: unknown; context: unknown }) => Promise<unknown>;
type Query = { table: string; op: string; filters: unknown[][] };

function fakeDb(reply: (q: Query) => unknown) {
  const log: Query[] = [];
  const from = (table: string) => {
    const q: Query = { table, op: "select", filters: [] };
    const proxy: object = new Proxy(
      {},
      {
        get(_t, prop: string) {
          if (prop === "then") {
            log.push(q);
            const res = { data: reply(q) ?? null, error: null };
            return (a: (v: unknown) => unknown, b: (e: unknown) => unknown) =>
              Promise.resolve(res).then(a, b);
          }
          return (...args: unknown[]) => {
            if (["insert", "update", "upsert", "delete"].includes(prop)) q.op = prop;
            else if (["eq", "in"].includes(prop)) q.filters.push([prop, ...args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };
  return { db: { from } as unknown as ToolCtx["db"], log };
}

const ORG = "org-1";
const ME = "11111111-1111-4111-8111-111111111111";
const session = (role: string, extra: Record<string, unknown> = {}) =>
  fakeDb((q) => {
    if (q.table === "profiles") return { current_org_id: ORG };
    if (q.table === "org_members") return role ? [{ role }] : [];
    if (q.table === "organizations") return { name: "Empresa A", currency: "EUR" };
    return extra[q.table];
  });
const context = (db: ToolCtx["db"]) => ({ supabase: db, userId: ME });

beforeEach(() => {
  h.writer.mockReset().mockResolvedValue(h.trusted);
  h.maintain.mockClear();
  h.weekly.mockClear();
});

describe("refreshSuggestions", () => {
  const refresh = refreshSuggestions as unknown as Call;

  it("writes with the trusted client, passing only the touched ids the person can see", async () => {
    const { db, log } = session("ae", { suggestions: [{ id: "mine" }] });
    await refresh({ data: { touched: ["mine", "someone-else"] }, context: context(db) });
    expect(h.maintain).toHaveBeenCalledWith(h.trusted, ORG, ["mine"]);
    const read = log.find((q) => q.table === "suggestions")!;
    expect(read.filters).toContainEqual(["eq", "org_id", ORG]);
    expect(read.filters).toContainEqual(["in", "id", ["mine", "someone-else"]]);
    expect(log.filter((q) => q.op !== "select")).toEqual([]);
  });

  it("someone outside the company never reaches the trusted client", async () => {
    const { db } = session("");
    await expect(refresh({ context: context(db) })).rejects.toThrow("No perteneces");
    expect(h.writer).not.toHaveBeenCalled();
    expect(h.maintain).not.toHaveBeenCalled();
  });
});

describe("generateWeeklyReport", () => {
  const generate = generateWeeklyReport as unknown as Call;

  it("the Owner's report is saved with the trusted client, scoped to their company", async () => {
    const { db } = session("owner");
    await generate({ context: context(db) });
    expect(h.weekly).toHaveBeenCalledWith(h.trusted, ORG);
  });

  it("an AE is refused before the trusted client is requested", async () => {
    const { db } = session("ae");
    await expect(generate({ context: context(db) })).rejects.toThrow("Solo Owner");
    expect(h.writer).not.toHaveBeenCalled();
    expect(h.weekly).not.toHaveBeenCalled();
  });
});

describe("CA4: a pending action runs only for its author and with their role (Telegram: privileged client)", () => {
  const action = {
    id: "p1",
    org_id: ORG,
    user_id: ME,
    tool: "set_currency",
    args: { currency: "USD" },
    summary: "Cambiar la moneda",
    status: "pending",
    conversation_id: null,
  };
  const telegram = (db: ToolCtx["db"]): ToolCtx => ({
    db,
    orgId: ORG,
    userId: ME,
    roles: ["ae"],
    currency: "EUR",
  });

  it("an AE confirming an Owner-only tool gets «Tu rol no permite esta acción»", async () => {
    const { db, log } = fakeDb((q) => (q.op === "select" ? action : [{ id: "p1" }]));
    const r = await decidePending(telegram(db), "p1", "confirm");
    expect(r).toMatchObject({ status: "failed", result: "Tu rol no permite esta acción" });
    expect(log.map((q) => q.table)).not.toContain("organizations");
  });

  it("someone else's id is «Acción no encontrada»", async () => {
    const { db, log } = fakeDb(() => null);
    await expect(decidePending(telegram(db), "theirs", "confirm")).rejects.toThrow(
      "Acción no encontrada",
    );
    expect(log[0]!.filters).toContainEqual(["eq", "user_id", ME]);
  });
});

describe("source guard: the browser never runs the writers of strategic suggestions", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  it("no component imports a function that writes action or strategy", () => {
    const writers =
      /import\s*\{[^}]*\b(decideExperiment|executeReview|syncSuggestions|syncStrategySuggestions|saveWeeklyReportNow)\b[^}]*\}\s*from\s*"@\/lib\/(?![\w-]+\.functions")/;
    const offenders = files(path.join(process.cwd(), "src/components"))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .filter((f) => writers.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
