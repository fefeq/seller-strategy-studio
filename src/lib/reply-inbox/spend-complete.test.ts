// @vitest-environment node
// G-007, CA7: the Gmail sync reaches every contacted lead, a receipt that cannot be saved is reported and not
// lost, and the Parallel poll does not swallow errors. Fictional data, no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({
  queries: [] as string[],
  admin: null as unknown,
  messages: [] as { id: string; from: string }[],
  broken: "",
}));
vi.mock("@/lib/reply-inbox/gmail.server", () => ({
  gmailConfigured: () => true,
  gmail: {
    listMessages: async (q: string) => {
      h.queries.push(q);
      if (h.broken && q.includes(h.broken)) throw new Error("buzón caído");
      return { messages: h.messages.filter((m) => q.includes(m.from)).map((m) => ({ id: m.id })) };
    },
    getMetadata: async (ids: string[]) =>
      h.messages
        .filter((m) => ids.includes(m.id))
        .map((m) => ({
          id: m.id,
          threadId: `t-${m.id}`,
          internalDate: String(Date.now()),
          payload: { headers: [{ name: "From", value: m.from }] },
        })),
    getBody: async () => ({
      payload: { mimeType: "text/plain", body: { data: btoa("Me interesa") } },
    }),
  },
}));
vi.mock("@/lib/reply-inbox/classification-provider.server", () => ({
  replyModelPorts: () => ({
    classify: async () => ({
      completed: true,
      output: null,
      usage: { inputTokens: 1, outputTokens: 1, costUsd: 0.03 },
    }),
    draft: async () => ({ completed: false, output: null, usage: null }),
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.admin;
  },
}));

import { syncReplies } from "@/lib/reply-inbox/sync.server";
import { classifyReplies } from "@/lib/reply-inbox/classify-pass.server";
import { pollTaskRun } from "@/lib/parallel-gateway";
import { checkRun } from "@/lib/parallel-core";
import { monthAiBudget } from "@/lib/ai-budget";
import { monthBudget } from "@/lib/orchestrator/runner";

beforeEach(() => {
  h.queries.length = 0;
  h.messages.length = 0;
  h.broken = "";
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const k of ["OPENROUTER_API_KEY", "LOVABLE_API_KEY", "PARALLEL_API_KEY"])
    vi.stubEnv(k, "test");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Gmail sync", () => {
  it("asks about every contacted lead, past the first 500 and 1000", async () => {
    const { db } = fakeDb({
      mailbox_links: [{ org_id: "o1", user_id: "u1", status: "active", replies_count: 0 }],
      leads: Array.from({ length: 1234 }, (_, i) => ({
        id: `l${String(i).padStart(5, "0")}`,
        org_id: "o1",
        stage: "contacted",
        email: `p${i}@example.invalid`,
      })),
    });
    await syncReplies(db);
    const asked = h.queries.join(" ").match(/p\d+@example\.invalid/g) ?? [];
    expect(new Set(asked).size).toBe(1234);
  });
});

describe("Gmail sync: marks and mailboxes", () => {
  const link = (org_id: string) => ({ org_id, user_id: "u1", status: "active", replies_count: 0 });
  const lead = (org_id: string, email: string) => ({
    id: `l-${org_id}`,
    org_id,
    stage: "contacted",
    email,
  });

  it("a refused «replied» mark is retried by the next pass", async () => {
    h.messages.push({ id: "m1", from: "ana@example.invalid" });
    let broken = true;
    const { db, tables } = fakeDb(
      { mailbox_links: [link("o1")], leads: [lead("o1", "ana@example.invalid")] },
      {
        fail: (o) => (broken && o.table === "lead_replied_marks" ? { message: "no" } : null),
      },
    );
    expect(await syncReplies(db)).toMatchObject({ marked: 0 });
    // Not stored as seen: otherwise the next pass would skip it and the lead would never be marked.
    expect(tables.inbox_replies ?? []).toEqual([]);
    expect(console.error).toHaveBeenCalledWith("reply sync: mark failed");
    broken = false;
    expect(await syncReplies(db)).toMatchObject({ found: 1, marked: 1 });
    expect(tables.lead_replied_marks).toHaveLength(1);
    expect(tables.inbox_replies).toHaveLength(1);
  });

  it("one broken mailbox does not stop the other companies", async () => {
    h.broken = "rota@example.invalid";
    h.messages.push({ id: "m2", from: "bea@example.invalid" });
    const { db } = fakeDb({
      mailbox_links: [link("o1"), link("o2")],
      leads: [lead("o1", "rota@example.invalid"), lead("o2", "bea@example.invalid")],
    });
    expect(await syncReplies(db)).toMatchObject({ found: 1, marked: 1, paused: "gmail_error" });
  });
});

describe("classification receipts", () => {
  const seed = {
    mailbox_links: [{ org_id: "o1", status: "active" }],
    inbox_replies: [
      {
        id: "r1",
        org_id: "o1",
        user_id: "u1",
        gmail_id: "g1",
        lead_id: null,
        kind: "human",
        classify_status: "pending",
        received_at: new Date().toISOString(),
      },
    ],
  };
  const refuse = (...tables: string[]) =>
    fakeDb(seed, {
      fail: (o) => (o.op === "insert" && tables.includes(o.table) ? { message: "no" } : null),
    });

  it("a refused receipt is reported and its cost kept in the spend ledger", async () => {
    const { db, tables } = refuse("inbox_reply_receipts");
    expect(await classifyReplies(db)).toMatchObject({ receiptErrors: 1 });
    expect(console.error).toHaveBeenCalledWith("reply classify: receipt insert failed");
    expect(tables.integration_usage).toEqual([
      expect.objectContaining({
        org_id: "o1",
        cost: 0.03,
        currency: "USD",
        cost_kind: "measured",
      }),
    ]);
  });

  // G2: a classification is AI. Saved either way, it shows once in the AI month and never in the EUR one.
  it.each([
    ["its receipt", [] as string[]],
    ["the ledger, when the receipt is refused", ["inbox_reply_receipts"]],
  ])("the charge saved in %s counts as AI, not as an integration", async (_where, refused) => {
    const { db } = refuse(...refused);
    await classifyReplies(db);
    expect((await monthAiBudget({ db, orgId: "o1" })).spent).toBeCloseTo(0.03, 6);
    expect(
      await monthBudget({ db, orgId: "o1", userId: "u1", roles: [], currency: "EUR" }),
    ).toMatchObject({ spent: 0, unknown: 0, complete: true, otherCurrencies: {}, rows: [] });
  });

  it("when the ledger refuses it too, the cost is still said in the log", async () => {
    const { db } = refuse("inbox_reply_receipts", "integration_usage");
    expect(await classifyReplies(db)).toMatchObject({ receiptErrors: 1 });
    expect(console.error).toHaveBeenCalledWith("reply classify: charge not saved", {
      cost_usd: 0.03,
    });
  });
});

describe("pollTaskRun", () => {
  const answer = (status: number) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status })),
    );

  it("reports a failure it cannot resolve instead of just «running»", async () => {
    answer(500);
    expect(await pollTaskRun("run-1")).toEqual({
      status: "running",
      error: "Parallel no responde ahora mismo. Vuelve a probar en unos minutos.",
    });
    expect(console.error).toHaveBeenCalledWith("Parallel poll failed", expect.anything());
  });

  it("an unknown run is failed", async () => {
    answer(404);
    expect(await pollTaskRun("run-1")).toMatchObject({ status: "failed" });
  });

  it("a run given up after an hour keeps the cause", async () => {
    answer(402);
    const { db, tables } = fakeDb({
      research_runs: [
        {
          id: "x1",
          org_id: "o1",
          status: "running",
          run_id: "run-1",
          created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        },
      ],
    });
    h.admin = db;
    await checkRun(null, "x1");
    expect(tables.research_runs![0]!.error).toMatch(/más de una hora.*créditos/s);
  });
});
