// @vitest-environment node
// tope-ia-usd CA5 and D7: with the cap reached, each piece of automatic AI stops before paying a provider and before
// reserving the work, so it runs once the cap allows it. What a person asks for keeps running. Fictional data.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({
  admin: null as unknown,
  searches: 0,
  briefs: 0,
  bodies: 0,
  briefOpts: null as unknown,
  plays: [] as string[],
}));
// Which plays the batch hands to the runner; the runner itself has its own tests.
vi.mock("@/lib/plays/custom/execution", () => ({
  executeCustomPlay: async (_ports: unknown, input: { playId: string }) => {
    h.plays.push(input.playId);
    return { status: "done", completedSteps: 1, evidenceCount: 0, suggestionCount: 0 };
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.admin;
  },
}));
vi.mock("@/lib/web-search", () => ({
  searchBoth: async () => {
    h.searches++;
    return [];
  },
}));
vi.mock("@/lib/apify-core", () => ({ linkedinSignalItems: async () => [] }));
// The in-memory client cannot run the rules query; the pilot refuses to work without them.
vi.mock("@/lib/knowledge-rules", async (orig) => ({
  ...(await orig<typeof import("@/lib/knowledge-rules")>()),
  loadAgentRules: async () => ({ ok: true, rules: [] }),
}));
vi.mock("@/lib/ai-core", async (orig) => ({
  ...(await orig<typeof import("@/lib/ai-core")>()),
  accountContext: async () => "Contexto ficticio",
  meetingBriefCore: async (_db: unknown, _id: unknown, _scope: unknown, opts: unknown) => {
    h.briefs++;
    h.briefOpts = opts;
    return { brief: "Brief ficticio" };
  },
}));
vi.mock("@/lib/reply-inbox/gmail.server", () => ({
  gmailConfigured: () => true,
  gmail: {
    getBody: async () => {
      h.bodies++;
      return {};
    },
  },
}));

import { AiPausedError } from "@/lib/ai-budget";
import { executeAutopilotAi } from "@/lib/autopilot-ai.server";
import { autopilotForOrg } from "@/lib/autopilot.server";
import { learnFrom } from "@/lib/memory.server";
import { refreshSignalsCore } from "@/lib/web-research-core";
import { classifyReplies } from "@/lib/reply-inbox/classify-pass.server";
import { runActiveCustomPlays } from "@/lib/plays/custom/adapters.server";
import { discoverForOrg } from "@/lib/discoveries.server";

const now = new Date();
const soon = new Date(now.getTime() + 3_600_000).toISOString();
const capped = (extra: Record<string, Record<string, unknown>[]> = {}) =>
  fakeDb({
    org_budgets: [{ org_id: "o1", ai_monthly_limit_usd: 0 }],
    org_members: [{ org_id: "o1", user_id: "u1", role: "owner" }],
    organizations: [{ id: "o1", currency: "USD", name: "Empresa Ficticia" }],
    meetings: [
      {
        id: "m1",
        org_id: "o1",
        title: "Demo",
        scheduled_at: soon,
        ai_brief: null,
        created_by: "u1",
      },
    ],
    accounts: [{ id: "a1", org_id: "o1", name: "Cuenta Ficticia", domain: "example.com" }],
    ...extra,
  });
const LONG = "Un texto suficientemente largo ".repeat(3);
const ctx = (db: never) => ({ db, orgId: "o1", userId: "u1", roles: ["owner"], currency: "USD" });

let fetcher: ReturnType<typeof vi.fn>;
beforeEach(() => {
  h.searches = h.briefs = h.bodies = 0;
  h.plays = [];
  h.admin = fakeDb().db;
  fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("OPENROUTER_API_KEY", "synthetic-not-a-secret");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("automatic AI over the cap", () => {
  it("pilot: no reservation and no call; the same action confirmed by a person runs", async () => {
    const { db } = capped();
    const admin = fakeDb();
    h.admin = admin.db;
    const args = { meeting_id: "m1" };
    await expect(
      executeAutopilotAi({ ...ctx(db), trigger: "automatic" }, "autopilot_prepare_meeting", args),
    ).rejects.toThrow(AiPausedError);
    expect(admin.tables["job_locks"]).toBeUndefined();
    expect(h.briefs).toBe(0);
    await executeAutopilotAi(ctx(db), "autopilot_prepare_meeting", args);
    expect(h.briefs).toBe(1);
  });

  // G3: the pilot checks before reserving; the gateway does not read the whole month again right after.
  it("pilot: the cap is read once per action", async () => {
    fetcher.mockResolvedValue(
      Response.json({
        choices: [{ message: { content: "Repaso ficticio" } }],
        usage: { is_byok: false, cost: 0.001 },
      }),
    );
    h.admin = fakeDb().db;
    const { db, log, tables } = capped({
      org_budgets: [{ org_id: "o1", ai_monthly_limit_usd: 10 }],
    });
    await executeAutopilotAi({ ...ctx(db), trigger: "automatic" }, "autopilot_review_account", {
      account_id: "a1",
    });
    expect(fetcher).toHaveBeenCalledOnce();
    expect(tables["integration_usage"]).toHaveLength(1);
    // Only the month's total reads custom_play_costs: once per check.
    expect(log.filter((o) => o.table === "custom_play_costs")).toHaveLength(1);
    await executeAutopilotAi({ ...ctx(db), trigger: "automatic" }, "autopilot_prepare_meeting", {
      meeting_id: "m1",
    });
    expect(h.briefOpts).toMatchObject({ trigger: "automatic", capChecked: true });
  });

  it("pilot: a cheap action it would run alone is left pending for a person", async () => {
    const { db, tables } = capped({
      lead_settings: [{ org_id: "o1", autopilot_action_threshold: 100 }],
      integration_usage: [
        {
          id: "h1",
          org_id: "o1",
          tool: "autopilot_prepare_meeting",
          service: "ai",
          currency: "USD",
          cost: 0.01,
          cost_kind: "measured",
          created_at: "2020-01-01T00:00:00Z",
        },
      ],
    });
    const out = await autopilotForOrg(db, "o1", now);
    expect(tables["agent_pending_actions"]).toEqual([
      expect.objectContaining({ tool: "autopilot_prepare_meeting" }),
    ]);
    // Trying to run it would leave a note for the meeting: it was only proposed.
    expect(out.notes.filter((n) => n.startsWith("Reunión"))).toEqual([]);
    expect(out.prepped).toBe(0);
    expect(h.briefs).toBe(0);
  });

  it("account news from a job stops before the paid search; a person's refresh runs", async () => {
    const { db } = capped();
    await expect(refreshSignalsCore(db, "a1", { orgId: "o1", userId: "" })).rejects.toThrow(
      AiPausedError,
    );
    expect(h.searches).toBe(0);
    await refreshSignalsCore(db, "a1");
    await refreshSignalsCore(db, "a1", { orgId: "o1", userId: "u1" });
    expect(h.searches).toBe(2);
  });

  // D9: only what Nokko learns by itself from the chat is automatic.
  it("memory from the chat waits, saying so without an error", async () => {
    const { db } = capped();
    await expect(learnFrom(ctx(db), { source: "chat", text: LONG })).resolves.toEqual({
      paused: true,
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each(["meeting", "decision"] as const)(
    "memory from a %s is the person's: it keeps learning, logged as manual",
    async (source) => {
      fetcher.mockResolvedValue(
        Response.json({
          choices: [{ message: { content: '{"facts":[]}' } }],
          usage: { is_byok: false, cost: 0.001 },
        }),
      );
      const { db, tables } = capped();
      await learnFrom(ctx(db), { source, text: LONG });
      expect(fetcher).toHaveBeenCalledOnce();
      expect(tables["integration_usage"]).toEqual([
        expect.objectContaining({ need: "memory", trigger: "manual" }),
      ]);
    },
  );

  it("inbox replies stay pending, unread by the AI", async () => {
    const { db, tables } = capped({
      mailbox_links: [{ org_id: "o1", status: "active" }],
      inbox_replies: [
        {
          id: "r1",
          org_id: "o1",
          kind: "human",
          classify_status: "pending",
          received_at: now.toISOString(),
        },
      ],
    });
    await classifyReplies(db, now);
    expect(tables["inbox_replies"]![0]!["classify_status"]).toBe("pending");
    expect(h.bodies).toBe(0);
  });

  // D7: only the plays with an AI step wait; one that just brings data keeps running, even behind older AI ones.
  it("custom plays with an AI step wait, not paused; data-only plays run", async () => {
    const play = (id: string, sources: string[], updated: number) => ({
      id,
      org_id: "o1",
      status: "activo",
      execution_pause: null,
      updated_at: new Date(now.getTime() + updated).toISOString(),
      definition: { steps: sources.map((source, i) => ({ n: i + 1, source, question: "x" })) },
    });
    const { db, tables } = capped({
      custom_plays: [
        play("news", ["news"], 1),
        play("reviews", ["reviews"], 2),
        play("mixed", ["competitors", "web"], 3),
        play("unreadable", [], 4),
        play("data", ["competitors", "people", "company", "posthog"], 5),
      ],
    });
    const r = await runActiveCustomPlays(db, "o1", now);
    expect(h.plays).toEqual(["data"]);
    expect(r).toMatchObject({ runs: 1, paused: 1 });
    expect(tables["custom_plays"]!.map((p) => p["status"])).toEqual(Array(5).fill("activo"));
  });

  it("under the cap every custom play runs, three per batch", async () => {
    const { db } = capped({
      org_budgets: [{ org_id: "o1", ai_monthly_limit_usd: null }],
      custom_plays: [1, 2, 3, 4].map((n) => ({
        id: `p${n}`,
        org_id: "o1",
        status: "activo",
        execution_pause: null,
        updated_at: new Date(now.getTime() + n).toISOString(),
        definition: { steps: [{ n: 1, source: "news", question: "x" }] },
      })),
    });
    await runActiveCustomPlays(db, "o1", now);
    expect(h.plays).toEqual(["p1", "p2", "p3"]);
  });

  it("the weekly discovery searches no companies or competitors and says why", async () => {
    const { db } = capped({
      icp_profiles: [{ id: "i1", org_id: "o1", name: "ICP" }],
      positioning: [{ org_id: "o1", category: "CRM", product_name: "Producto" }],
    });
    const r = await discoverForOrg(db, "o1", now);
    expect(r.notes.join(" ")).toContain("tope mensual de IA");
    expect(r.added).toMatchObject({ company: 0, competitor: 0 });
    expect(h.searches).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
