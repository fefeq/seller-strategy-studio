// @vitest-environment node
// tope-ia-usd CA2, CA3 and D7 on the chat agent, which has its own client: real AI SDK, stubbed provider stream.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({ chain: ["openrouter"] as string[] }));
vi.mock("@/lib/gemini", async (orig) => ({
  ...(await orig<typeof import("@/lib/gemini")>()),
  aiProviders: () => h.chain,
}));
vi.mock("@/lib/memory.server", () => ({
  memoryBlock: async () => "",
  learnFrom: async () => undefined,
  rememberDecision: async () => undefined,
}));
vi.mock("@/lib/after-response.server", () => ({ afterResponse: () => undefined }));

import { runAgent } from "@/lib/agent/agent.server";

const chunk = (extra: object) =>
  `data: ${JSON.stringify({ id: "1", object: "chat.completion.chunk", created: 1, model: "m", ...extra })}\n\n`;
const stream = (usage: object) =>
  new Response(
    chunk({
      choices: [{ index: 0, delta: { role: "assistant", content: "Hola." }, finish_reason: null }],
    }) +
      chunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) +
      chunk({
        choices: [],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, ...usage },
      }) +
      "data: [DONE]\n\n",
    { headers: { "content-type": "text/event-stream" } },
  );

const turn = (db: never, trigger?: "automatic") =>
  runAgent(
    { db, orgId: "o1", userId: "u1", roles: ["ae"], currency: "EUR", trigger },
    {
      conversationId: "c1",
      text: "frase-secreta-del-prompt",
      channel: "app",
      mode: "chat",
      orgName: "Empresa Ficticia",
    },
  );
// A cap already reached: the chat is asked by a person, so it still answers (the in-memory client reads no rules).
const capped = () => fakeDb({ org_budgets: [{ org_id: "o1", ai_monthly_limit_usd: 0 }] });

let fetcher: ReturnType<typeof vi.fn>;
beforeEach(() => {
  h.chain = ["openrouter"];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubEnv("OPENROUTER_API_KEY", "synthetic-not-a-secret");
  vi.stubEnv("GEMINI_API_KEY", "synthetic-not-a-secret");
  fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the chat agent's spend", () => {
  it("one measured USD row per model request, also over the cap", async () => {
    fetcher.mockResolvedValueOnce(stream({ cost: 0.007, is_byok: false }));
    const { db, tables } = capped();
    await expect(turn(db)).resolves.toMatchObject({ text: expect.stringContaining("Hola.") });
    expect(JSON.parse(String(fetcher.mock.calls[0]![1].body)).usage).toEqual({ include: true });
    expect(tables["integration_usage"]).toEqual([
      expect.objectContaining({
        org_id: "o1",
        user_id: "u1",
        service: "ai",
        need: "agent_chat",
        trigger: "manual",
        currency: "USD",
        cost: 0.007,
        cost_kind: "measured",
      }),
    ]);
    expect(JSON.stringify(tables["integration_usage"])).not.toMatch(/frase-secreta|Hola/);
  });

  it("Gemini reports no cost: «sin dato»; the rejected OpenRouter request is no charge", async () => {
    h.chain = ["openrouter", "gemini"];
    fetcher
      .mockResolvedValueOnce(new Response('{"error":{"message":"quota"}}', { status: 429 }))
      .mockResolvedValueOnce(stream({}));
    const { db, tables } = capped();
    await expect(turn(db)).resolves.toMatchObject({ text: expect.stringContaining("Hola.") });
    expect(tables["integration_usage"]).toEqual([
      expect.objectContaining({ cost: null, cost_kind: "unknown" }),
    ]);
  });

  it("an automatic turn whose row is refused fails, with no second provider", async () => {
    h.chain = ["openrouter", "gemini"];
    fetcher.mockResolvedValue(stream({ cost: 0.007, is_byok: false }));
    const { db } = fakeDb(
      {},
      {
        fail: (o) =>
          o.op === "insert" && o.table === "integration_usage" ? { message: "no" } : null,
      },
    );
    await expect(turn(db, "automatic")).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("the Lovable gateway: no answer is one «sin dato» row per attempt", async () => {
    h.chain = ["lovable"];
    vi.stubEnv("LOVABLE_API_KEY", "synthetic-not-a-secret");
    fetcher.mockImplementation(async () => new Response("{}", { status: 400 }));
    const rejected = capped();
    await expect(turn(rejected.db)).rejects.toThrow();
    expect(rejected.tables["integration_usage"] ?? []).toEqual([]);
    fetcher.mockReset().mockRejectedValue(new Error("socket hang up"));
    const silent = capped();
    await expect(turn(silent.db)).rejects.toThrow();
    expect(fetcher.mock.calls.length).toBeGreaterThan(0);
    expect(silent.tables["integration_usage"]).toHaveLength(fetcher.mock.calls.length);
  });

  it("a request that got no answer is one «sin dato» row", async () => {
    fetcher.mockRejectedValue(new TypeError("socket hang up"));
    const { db, tables } = capped();
    await expect(turn(db)).rejects.toThrow();
    expect(tables["integration_usage"]).toEqual([
      expect.objectContaining({ cost: null, cost_kind: "unknown" }),
    ]);
  });
});
