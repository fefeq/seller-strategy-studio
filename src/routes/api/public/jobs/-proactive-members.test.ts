// @vitest-environment node
// O-002 (specs/tanda-hallazgos): urgent suggestions and the daily digest on Telegram only reach who is a member of the
// organisation today (org_members), not whoever still has it as current_org_id. Fictional ids, no customer data.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  sent: [] as string[],
  db: null as unknown,
}));

vi.mock("@/integrations/supabase/cron-auth", () => ({ authenticateCronRequest: async () => null }));
vi.mock("@/integrations/supabase/client.server", () => ({
  get supabaseAdmin() {
    return h.db;
  },
}));
vi.mock("@/lib/telegram.server", () => ({
  telegramConfigured: () => true,
  sendText: async (chatId: string) => void h.sent.push(chatId),
}));

// The hourly path with background jobs ready: it reaches notifyUrgent without running the per-company work.
vi.mock("@/lib/notices.server", () => ({ flushHeldNotices: async () => 0 }));
vi.mock("@/lib/reply-inbox/sync.server", () => ({ syncReplies: async () => undefined }));
vi.mock("@/lib/reply-inbox/classify-pass.server", () => ({
  classifyReplies: async () => undefined,
}));
vi.mock("@/lib/inngest/send.server", () => ({
  trySend: async () => undefined,
  inngestReady: async () => true,
  sendEvents: async () => undefined,
}));
vi.mock("@/lib/daily-email.server", () => ({ runDailyEmails: async () => ({ sent: 0 }) }));

import { Route } from "./proactive";

const ORG = "org-1";
const MEMBER = { user_id: "u-member", chat_id: "chat-member" };
const FORMER = { user_id: "u-former", chat_id: "chat-former" };
const SUGGESTION = {
  id: "s-1",
  title: "Titulo ficticio",
  body: "Cuerpo ficticio",
  action: null,
  strategy: null,
  detector: "x",
  dedupe_key: "x:1",
  priority: 1,
  created_at: "2026-11-09T08:00:00Z",
};

/** A client that answers by table and the equality filters of the chain. */
function fakeDb(): unknown {
  const answer = (table: string, eq: Record<string, unknown>, single: boolean): unknown => {
    if (table === "job_locks") return { data: [{ name: "lock" }], error: null };
    if (table === "channel_links") return { data: [MEMBER, FORMER], error: null };
    if (table === "profiles")
      return { data: { current_org_id: ORG, full_name: "Nombre Ficticio" }, error: null };
    if (table === "org_members") {
      const rows = [{ org_id: ORG, user_id: MEMBER.user_id, role: "owner" }].filter(
        (r) =>
          (eq.org_id === undefined || eq.org_id === r.org_id) &&
          (eq.user_id === undefined || eq.user_id === r.user_id),
      );
      return { data: single ? (rows[0] ?? null) : rows, error: null };
    }
    if (table === "suggestions") return { data: [SUGGESTION], error: null };
    return { data: single ? null : [], error: null };
  };
  const chain = (table: string, eq: Record<string, unknown> = {}): object =>
    new Proxy(
      {},
      {
        get: (_t, prop: string) => {
          if (prop === "then")
            return (f: (v: unknown) => unknown, g?: (e: unknown) => unknown) =>
              Promise.resolve(answer(table, eq, false)).then(f, g);
          if (prop === "maybeSingle" || prop === "single")
            return () => Promise.resolve(answer(table, eq, true));
          if (prop === "eq")
            return (col: string, val: unknown) => chain(table, { ...eq, [col]: val });
          return () => chain(table, eq);
        },
      },
    );
  return { from: (t: string) => chain(t) };
}

type Post = (a: { request: Request }) => Promise<Response>;
async function run(kind?: string) {
  const post = (Route.options as unknown as { server: { handlers: { POST: Post } } }).server
    .handlers.POST;
  await post({
    request: new Request("http://localhost/api/public/jobs/proactive", {
      method: "POST",
      body: JSON.stringify(kind ? { kind } : {}),
    }),
  });
}

beforeEach(() => {
  h.sent = [];
  h.db = fakeDb();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("Telegram from the proactive job only reaches current members (O-002)", () => {
  it("digest: the member gets it, the former member with current_org_id does not", async () => {
    await run("digest");
    expect(h.sent).toContain(MEMBER.chat_id);
    expect(h.sent).not.toContain(FORMER.chat_id);
  });

  it("urgent: the member gets it, the former member with current_org_id does not", async () => {
    await run();
    expect(h.sent).toContain(MEMBER.chat_id);
    expect(h.sent).not.toContain(FORMER.chat_id);
  });
});
