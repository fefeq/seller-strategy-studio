// @vitest-environment node
// G-007, CA7: the Gmail sync reaches every contacted lead, a receipt that cannot be saved is reported and not
// lost, and the Parallel poll does not swallow errors. Fictional data, no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({ queries: [] as string[], admin: null as unknown }));
vi.mock("@/lib/reply-inbox/gmail.server", () => ({
  gmailConfigured: () => true,
  gmail: {
    listMessages: async (q: string) => {
      h.queries.push(q);
      return { messages: [] };
    },
    getMetadata: async () => [],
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

beforeEach(() => {
  h.queries.length = 0;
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
