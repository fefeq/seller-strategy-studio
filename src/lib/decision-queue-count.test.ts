// T8 (specs/cola-unica D8, CA5): one number. The daily email and the agent say what loadDecisionQueue counts, and no
// other reader counts the queue tables on its own. Fictional data.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildDailyContent, SERVER_DETECTORS } from "@/lib/daily-email.server";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";
import { DEFAULT_DAILY, dailyEmailBody, dailySubject } from "@/lib/daily-email";
import { executeTool } from "@/lib/agent/tools";
import { loadDecisionQueue } from "@/lib/decision-queue-data";
import type { Db } from "@/lib/org-data";

const ORG = "org-1";
const ME = "u1";
const base = { org_id: ORG, status: "pending", created_at: "2026-12-01T00:00:00Z" };
const pilot = (id: string, tool: string) => ({
  ...base,
  id,
  user_id: ME,
  tool,
  source: "autopilot",
  args: { account_id: "acc1" },
  summary: `Piloto automático · Paso ${id}`,
});
const SEED: Record<string, unknown[]> = {
  organizations: [{ name: "Empresa", currency: "EUR" }],
  org_members: [{ role: "sales_leader" }],
  suggestions: [
    {
      ...base,
      // This fake ignores filters: the one row is both the pending suggestion and the accepted origin of c1.
      status: "approved",
      id: "s1",
      user_id: ME,
      priority: 1,
      title: "Llamar a Acme",
      body: "",
      detector: "stale_deal",
      dedupe_key: "x:1",
      strategy: null,
    },
  ],
  agent_pending_actions: [
    {
      ...base,
      id: "g1",
      user_id: ME,
      tool: "create_task",
      source: "mcp",
      args: {},
      summary: "Crear tarea",
    },
    pilot("g2", "complete_account"),
    pilot("g3", "research_account"),
  ],
  approvals: [{ ...base, id: "ap1", kind: "other", title: "Descuento", created_by: null }],
  strategy_changes: [
    { ...base, id: "c1", suggestion_id: "s1", element: "icp", op: "manual", target_table: null },
  ],
};

/** Answers each table with its seeded rows, whatever the chain; `failing` tables answer with an error. */
const db = (failing: string[] = [], seed: Record<string, unknown[]> = SEED) =>
  ({
    from: (table: string) => {
      let single = false;
      const q: object = new Proxy(
        {},
        {
          get: (_t, p) => {
            if (p === "then")
              return (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
                Promise.resolve(
                  failing.includes(table)
                    ? { data: null, error: { message: "boom" } }
                    : {
                        data: single ? (seed[table]?.[0] ?? null) : (seed[table] ?? []),
                        count: (seed[table] ?? []).length,
                        error: null,
                      },
                ).then(ok, ko);
            return () => {
              if (p === "maybeSingle" || p === "single") single = true;
              return q;
            };
          },
        },
      );
      return q;
    },
  }) as unknown as Db;

const NOW = new Date("2026-12-02T08:00:00Z");

describe("one number everywhere", () => {
  it("the queue counts 1 suggestion, 1 action, 1 approval, 1 change and the pilot once = 5", async () => {
    const q = await loadDecisionQueue(db(), { orgId: ORG, userId: ME, roles: ["sales_leader"] });
    expect(q.items).toHaveLength(5);
  });

  it("the daily email says that number in the subject and never lists more than it counts", async () => {
    const c = await buildDailyContent(db(), ME, ORG, NOW, DEFAULT_DAILY);
    expect(c.pending).toBe(5);
    expect(c.partial).toBe(false);
    expect(dailySubject(c)).toBe("Empresa · 5 cosas necesitan tu decisión hoy");
    expect(c.decisions).toHaveLength(4);
    expect(c.decisions[0]).toBe("Llamar a Acme");
    expect(c.decisions[3]).toBe("y 2 más en Sugerencias");
  });

  // D24: what anyone can write freely (an approval, a proposed action) does not travel by email.
  it("approvals and agent actions go by their type only; suggestions keep their title", async () => {
    const listed = async (seed: Record<string, unknown[]>) =>
      (await buildDailyContent(db([], { ...SEED, ...seed }), ME, ORG, NOW, DEFAULT_DAILY))
        .decisions;
    const none = { suggestions: [], strategy_changes: [] };
    const all = await listed(none);
    expect(all.slice().sort()).toEqual([
      "Acción del agente",
      "Acción del agente",
      "Aprobación pendiente",
    ]);
    expect((await listed({ agent_pending_actions: [], approvals: [] }))[0]).toBe("Llamar a Acme");
  });

  // D25: a member can insert a suggestion with any title; only what the server writes travels by email.
  it("a suggestion the server did not generate goes by its type only", async () => {
    const one = async (over: Record<string, unknown>) =>
      (
        await buildDailyContent(
          db([], {
            ...SEED,
            agent_pending_actions: [],
            approvals: [],
            strategy_changes: [],
            suggestions: [{ ...(SEED.suggestions![0] as object), ...over }],
          }),
          ME,
          ORG,
          NOW,
          DEFAULT_DAILY,
        )
      ).decisions[0];
    for (const detector of ["inventado", "setup_question", "strategy_icp"])
      expect(await one({ detector })).toBe("Sugerencia pendiente");
    expect(await one({ detector: "lead_enriched" })).toBe("Llamar a Acme");
    const strategy = buildStrategySuggestion({
      element: "icp",
      kind: "change",
      action_type: "experiment",
      cause: "x",
      priority: 2,
      title: "t",
      body: "b",
      evidence: [{ table: "deals", id: "d1", label: "D" }],
    }).strategy;
    // A strategic suggestion is only listed while it is open.
    const open = { detector: "strategy_icp", strategy, status: "pending" };
    expect(await one(open)).toBe("Llamar a Acme");
  });

  it("a strategy change keeps a title only when the server wrote its suggestion", async () => {
    const c = await buildDailyContent(
      db([], { ...SEED, agent_pending_actions: [], approvals: [] }),
      ME,
      ORG,
      NOW,
      DEFAULT_DAILY,
    );
    expect(c.decisions).toContain("Cambio de estrategia");
  });

  it("every detector of the proactive rules counts as the server's", () => {
    const dir = "src/lib/proactive/detectors";
    const ids = readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
      .flatMap((f) =>
        [...readFileSync(`${dir}/${f}`, "utf8").matchAll(/detector: "(\w+)"/g)].map((m) => m[1]!),
      );
    expect(ids.length).toBeGreaterThan(10);
    expect(ids.filter((id) => !SERVER_DETECTORS.has(id))).toEqual([]);
  });

  it("none of the detectors a member may insert counts as the server's (migration 0118)", () => {
    const sql = readFileSync(
      "drizzle/migrations/0118_suggestions_action_column_grants.sql",
      "utf8",
    );
    const list = /detector IN \(([^)]*)\)/.exec(sql)![1]!;
    const insertable = [...list.matchAll(/'(\w+)'/g)].map((m) => m[1]!);
    expect(insertable).toContain("setup_question");
    expect(insertable.filter((d) => SERVER_DETECTORS.has(d))).toEqual([]);
  });

  it("with a source unread the email says «al menos», and never «nada pendiente»", async () => {
    const c = await buildDailyContent(db(["approvals"]), ME, ORG, NOW, DEFAULT_DAILY);
    expect(dailySubject(c)).toBe("Empresa · al menos 4 cosas necesitan tu decisión hoy");
    const empty = await buildDailyContent(
      db(["suggestions", "agent_pending_actions", "approvals", "strategy_changes"]),
      ME,
      ORG,
      NOW,
      DEFAULT_DAILY,
    );
    expect(dailyEmailBody(empty, "https://x").text).not.toContain("Nada pendiente de ti.");
  });

  it("the agent reports the same total", async () => {
    const r = (await executeTool(
      { db: db(), orgId: ORG, userId: ME, roles: ["sales_leader"], currency: "EUR" },
      "list_suggestions",
      {},
    )) as { total_pendientes_de_decision: number; sugerencias: unknown[] };
    expect(r.total_pendientes_de_decision).toBe(5);
    expect(r.sugerencias).toHaveLength(1);
  });

  it.each([
    "src/lib/daily-email.server.ts",
    "src/components/briefing.tsx",
    "src/routes/_authenticated/home.tsx",
    "src/components/home/today-inbox.tsx",
    "src/hooks/screen-queries.ts",
  ])("%s does not count approvals or agent actions on its own", (file) => {
    const code = readFileSync(file, "utf8");
    expect(code).not.toContain('from("approvals")');
    expect(code).not.toContain('from("agent_pending_actions")');
  });
});
