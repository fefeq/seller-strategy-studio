// @vitest-environment node
// specs/mcp-gasto CA1: the MCP tools that call the AI are limited per person. The whole handler runs, with the real
// tool registry and ai-gateway; the database, Drive and the provider's `fetch` are fakes. Fictional data.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({ ctx: null as unknown, admin: null as unknown }));
vi.mock("@/lib/mcp/context", async (orig) => ({
  ...(await orig<typeof import("@/lib/mcp/context")>()),
  mcpCtx: async () => h.ctx,
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.admin;
  },
}));
vi.mock("@/lib/google-drive", async (orig) => ({
  ...(await orig<typeof import("@/lib/google-drive")>()),
  getFile: async (id: string) =>
    id === "rootfolder0000000001"
      ? { id, name: "Empresa", mimeType: "application/vnd.google-apps.folder" }
      : {
          id,
          name: "Ficticio.pdf",
          mimeType: "application/pdf",
          size: "10",
          parents: ["rootfolder0000000001"],
        },
  downloadBytes: async () => new Uint8Array([1, 2, 3]),
}));

import { agentMcpTools } from "@/lib/mcp/tools/agent-tools";
import { MCP_AI_PER_DAY, MCP_AI_PER_HOUR, mcpAiGate } from "@/lib/mcp/ai-limit";
import { executeTool, type ToolCtx } from "@/lib/agent/tools";
import { ASK_OWNER } from "@/components/home/strategy-week-line";

const ORG = "org-1";
const USER = "11111111-1111-4111-8111-111111111111";
const ACCOUNT = "22222222-2222-4222-8222-222222222222";
const LEAD = "33333333-3333-4333-8333-333333333333";
const HOUR = 3_600_000;

const CALLS = [
  ["draft_proposal", { account_id: ACCOUNT }],
  ["draft_followup", { lead_id: LEAD }],
  ["drive_read_file", { file: "filepdf0000000000001" }],
] as const;

const used = (n: number, ago: number, over: Record<string, unknown> = {}) =>
  Array.from({ length: n }, (_, i) => ({
    id: `u-${ago}-${i}`,
    org_id: ORG,
    user_id: USER,
    tool: "draft_followup",
    service: "ai",
    cost: null,
    currency: "USD",
    cost_kind: "unknown",
    created_at: new Date(Date.now() - ago).toISOString(),
    ...over,
  }));

const provider = vi.fn(async () =>
  Response.json({ candidates: [{ content: { parts: [{ text: "Borrador ficticio" }] } }] }),
);

function setup(usage: Record<string, unknown>[] = [], roles = ["ae"]) {
  const fake = fakeDb({
    integration_usage: usage,
    accounts: [{ id: ACCOUNT, org_id: ORG, name: "Cuenta Ficticia" }],
    leads: [
      {
        id: LEAD,
        org_id: ORG,
        company: "Ficticia SL",
        stage: "contacted",
        contacted_at: new Date(Date.now() - 4 * 24 * HOUR).toISOString(),
        email: null,
      },
    ],
    drive_folders: [
      { org_id: ORG, account_id: null, folder_id: "rootfolder0000000001", name: "Empresa" },
    ],
  });
  h.ctx = { db: fake.db, orgId: ORG, userId: USER, roles, currency: "EUR", orgName: "Ficticia" };
  h.admin = fake.db;
  return fake;
}

const call = (name: string, args: unknown) => {
  const tool = agentMcpTools.find((t) => t.name === name)!;
  // The registry mixes tools with and without app context: their handlers only share this shape.
  return (tool.handler as unknown as (a: unknown, c: unknown) => Promise<unknown>)(args, {});
};

beforeEach(() => {
  provider.mockClear();
  vi.stubGlobal("fetch", provider);
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  vi.stubEnv("AI_PROVIDER", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const perHour = `Llegaste al límite de ${MCP_AI_PER_HOUR} pedidos con IA por hora. Prueba de nuevo en unos minutos.`;
const perDay = `Llegaste al límite de ${MCP_AI_PER_DAY} pedidos con IA por día. Prueba de nuevo más tarde.`;

describe("MCP AI limit per person (CA1)", () => {
  it("the limits are 30 per hour and 200 per day", () => {
    expect([MCP_AI_PER_HOUR, MCP_AI_PER_DAY]).toEqual([30, 200]);
  });

  it.each(CALLS)(
    "%s under the limit calls the AI and records user and tool",
    async (name, args) => {
      const fake = setup(used(MCP_AI_PER_HOUR - 1, 60_000));
      await call(name, args);
      expect(provider).toHaveBeenCalledTimes(1);
      expect(fake.tables["integration_usage"]!.at(-1)).toMatchObject({
        org_id: ORG,
        user_id: USER,
        tool: name,
        trigger: "manual",
      });
    },
  );

  it.each(CALLS)("%s at the hourly limit says so and does not call the AI", async (name, args) => {
    setup(used(MCP_AI_PER_HOUR, 60_000));
    await expect(call(name, args)).rejects.toThrow(perHour);
    expect(provider).not.toHaveBeenCalled();
  });

  it("at the daily limit says so even with a quiet last hour", async () => {
    setup(used(MCP_AI_PER_DAY, 5 * HOUR));
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(perDay);
    expect(provider).not.toHaveBeenCalled();
  });

  it("counts across the person's companies, and only their own MCP calls of the last day", async () => {
    setup(used(MCP_AI_PER_HOUR, 60_000, { org_id: "org-2" }));
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(perHour);
    setup([
      ...used(MCP_AI_PER_HOUR, 60_000, { user_id: "someone-else" }),
      ...used(MCP_AI_PER_HOUR, 60_000, { tool: null }),
      ...used(MCP_AI_PER_DAY, 25 * HOUR),
    ]);
    await call("draft_followup", { lead_id: LEAD });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("calls in flight count too: parallel requests cannot go past the limit", async () => {
    setup(used(MCP_AI_PER_HOUR - 1, 60_000));
    const out = await Promise.allSettled([
      call("draft_followup", { lead_id: LEAD }),
      call("draft_followup", { lead_id: LEAD }),
      call("draft_followup", { lead_id: LEAD }),
    ]);
    expect(out.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("if the usage cannot be read, the AI is not called", async () => {
    setup();
    h.admin = fakeDb({}, { fail: () => ({ message: "boom" }) }).db;
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(
      "No pude comprobar tu límite de pedidos con IA.",
    );
    expect(provider).not.toHaveBeenCalled();
  });
});

describe("the row of a call cannot be lost to skip the limit (CA1)", () => {
  /** A client whose inserts into the ledger are refused; everything else is the same database. */
  const refusing = (db: unknown) => ({
    from: (table: string) => {
      const q = (db as { from: (t: string) => Record<string, unknown> }).from(table);
      if (table === "integration_usage")
        q["insert"] = () => Promise.resolve({ error: { message: "rls", code: "42501" } });
      return q;
    },
  });
  // What RLS does when the person switches company while the model answers: the insert with their client is refused.
  const refuseInsert = () => {
    const fake = setup();
    h.ctx = { ...(h.ctx as object), db: refusing(fake.db) };
    return fake;
  };

  it.each(CALLS)(
    "%s writes it with the server's client, with company and person",
    async (name, args) => {
      const fake = refuseInsert();
      await call(name, args);
      expect(fake.tables["integration_usage"]).toEqual([
        expect.objectContaining({ org_id: ORG, user_id: USER, tool: name }),
      ]);
    },
  );

  it("if not even that works, the person still gets the paid answer, and the call still counts", async () => {
    const logged: unknown[][] = [];
    vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void logged.push(a));
    const fake = setup(used(MCP_AI_PER_HOUR - 1, 60_000, { user_id: "lost-row" }), ["ae"]);
    h.ctx = { ...(h.ctx as object), userId: "lost-row" };
    h.admin = refusing(fake.db);
    await expect(call("draft_followup", { lead_id: LEAD })).resolves.toBeDefined();
    expect(provider).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged)).toContain("integration_usage insert failed");
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(perHour);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it.each(["orgId", "userId"])("a gate without %s cannot be built", (key) => {
    const who = { orgId: ORG, userId: USER, roles: ["ae"], [key]: "" };
    expect(() => mcpAiGate(who, "draft_followup")).toThrow();
  });
});

describe("calls in flight and their rows (D8)", () => {
  const person = (userId: string) => ({ orgId: ORG, userId, roles: ["ae"] });

  it("a call is never counted twice: its own hold, and a row already written", async () => {
    setup(used(MCP_AI_PER_HOUR - 2, 60_000, { user_id: "two-asks" }));
    const fake = h.admin as {
      from: (t: string) => { insert: (r: unknown) => PromiseLike<unknown> };
    };
    const row = () =>
      fake.from("integration_usage").insert({
        user_id: "two-asks",
        tool: "drive_read_file",
        created_at: new Date().toISOString(),
      });
    const gate = mcpAiGate(person("two-asks"), "drive_read_file");
    // Two model calls inside one tool call, with room for exactly two.
    await gate.check();
    await row();
    gate.recorded(true);
    await gate.check();
    await row();
    gate.recorded(true);
    gate.release();
    await expect(mcpAiGate(person("two-asks"), "drive_read_file").check()).rejects.toThrow(perHour);
  });

  it("its own hold does not count against itself before the row is written", async () => {
    setup(used(MCP_AI_PER_HOUR - 2, 60_000, { user_id: "no-row-yet" }));
    const gate = mcpAiGate(person("no-row-yet"), "drive_read_file");
    await gate.check();
    await expect(gate.check()).resolves.toBeUndefined();
    gate.release();
  });

  it("another call sees a written row once, even while the first has not ended", async () => {
    setup(used(MCP_AI_PER_HOUR - 2, 60_000, { user_id: "still-running" }));
    const first = mcpAiGate(person("still-running"), "draft_followup");
    await first.check();
    await (h.admin as { from: (t: string) => { insert: (r: unknown) => PromiseLike<unknown> } })
      .from("integration_usage")
      .insert({
        user_id: "still-running",
        tool: "draft_followup",
        created_at: new Date().toISOString(),
      });
    first.recorded(true);
    const second = mcpAiGate(person("still-running"), "draft_followup");
    await expect(second.check()).resolves.toBeUndefined();
    first.release();
    second.release();
  });
});

describe("monthly AI cap by MCP (CA2)", () => {
  const month = new Date().toISOString();
  const capped = (roles: string[]) => {
    const fake = setup(
      [
        {
          id: "c-1",
          org_id: ORG,
          user_id: "someone-else",
          service: "ai",
          cost: 10,
          currency: "USD",
          cost_kind: "measured",
          created_at: month,
        },
      ],
      roles,
    );
    fake.tables["org_budgets"] = [{ org_id: ORG, ai_monthly_limit_usd: 10 }];
    return fake;
  };

  it.each(CALLS)(
    "%s with the cap reached says so to the Owner and does not call the AI",
    async (name, args) => {
      capped(["owner"]);
      await expect(call(name, args)).rejects.toThrow(
        "Se llegó al tope mensual de IA. Ver el tope: https://nokko.ai/integrations#tope-ia",
      );
      expect(provider).not.toHaveBeenCalled();
    },
  );

  it("anyone else is told to ask the Owner, in the words of Inicio (FL-85)", async () => {
    capped(["ae"]);
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(
      `Se llegó al tope mensual de IA. ${ASK_OWNER}`,
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it("an unreadable spend stops it too", async () => {
    capped(["ae"]);
    h.admin = fakeDb(
      {},
      { fail: (op) => (op.table === "org_budgets" ? { message: "boom" } : null) },
    ).db;
    await expect(call("draft_followup", { lead_id: LEAD })).rejects.toThrow(
      "No pude leer el gasto de IA del mes. Prueba de nuevo en unos minutos.",
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it("in the app, what a person asks for keeps running with the same cap reached", async () => {
    const fake = capped(["ae"]);
    await executeTool(h.ctx as ToolCtx, "draft_followup", { lead_id: LEAD });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(fake.tables["integration_usage"]!.at(-1)).toMatchObject({ tool: null });
  });
});
