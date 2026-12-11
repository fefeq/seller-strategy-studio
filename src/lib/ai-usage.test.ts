// tope-ia-usd CA2, CA3, CA5 and CA9 on the shared gateway: real ask() and askJev(), stubbed fetch, in-memory ledger.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";
import { ask } from "@/lib/ai-gateway";
import { askJev } from "@/lib/jev.server";
import { AiPausedError } from "@/lib/ai-budget";
import type { AiUsage } from "@/lib/ai-usage";

const PROMPT = "frase-secreta-del-prompt";
const ANSWER = "frase-secreta-de-la-respuesta";
const BODY = "frase-secreta-del-error";

const reply = (body: unknown, status = 200) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const openrouter = (usage?: object) =>
  reply({ choices: [{ message: { content: ANSWER } }], ...(usage ? { usage } : {}) });
const gemini = () => reply({ candidates: [{ content: { parts: [{ text: ANSWER }] } }] });

function ledger(seed: Record<string, Record<string, unknown>[]> = {}, fail?: Fail) {
  const f = fakeDb(seed, fail ? { fail } : {});
  const usage: AiUsage = {
    db: f.db,
    orgId: "o1",
    userId: "u1",
    trigger: "manual",
    need: "structure_icp",
  };
  return { ...f, usage, rows: () => f.tables["integration_usage"] ?? [] };
}
const capped = {
  org_budgets: [{ org_id: "o1", ai_monthly_limit_usd: 0 }],
};
let fetcher: ReturnType<typeof vi.fn>;
const answers = (...list: (Response | Error)[]) => {
  for (const r of list)
    fetcher.mockImplementationOnce(async () => {
      if (r instanceof Error) throw r;
      return r;
    });
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubEnv("OPENROUTER_API_KEY", "synthetic-not-a-secret");
  vi.stubEnv("GEMINI_API_KEY", "synthetic-not-a-secret");
  vi.stubEnv("AI_PROVIDER", "");
  vi.stubEnv("AI_LOVABLE_FALLBACK", "");
  fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("one row per AI call (CA2, CA3)", () => {
  it("OpenRouter: asks for the cost and saves it as measured USD", async () => {
    const l = ledger();
    answers(openrouter({ is_byok: false, cost: 0.02 }));
    await expect(ask(PROMPT, PROMPT, { usage: l.usage })).resolves.toBe(ANSWER);
    expect(JSON.parse(String(fetcher.mock.calls[0]![1].body)).usage).toEqual({ include: true });
    expect(l.rows()).toEqual([
      expect.objectContaining({
        org_id: "o1",
        user_id: "u1",
        service: "ai",
        need: "structure_icp",
        trigger: "manual",
        currency: "USD",
        cost: 0.02,
        cost_kind: "measured",
      }),
    ]);
  });

  it("OpenRouter with the company's key: the upstream cost", async () => {
    const l = ledger();
    answers(
      openrouter({ is_byok: true, cost: 9, cost_details: { upstream_inference_cost: 0.004 } }),
    );
    await ask("s", "u", { usage: l.usage });
    expect(l.rows()[0]).toMatchObject({ cost: 0.004, cost_kind: "measured" });
  });

  it("no cost reported, or Gemini: «sin dato», never 0", async () => {
    const l = ledger();
    answers(openrouter(), reply({ error: "x" }, 429), gemini());
    await ask("s", "u", { usage: l.usage });
    await ask("s", "u", { usage: l.usage });
    expect(l.rows()).toHaveLength(2);
    for (const r of l.rows()) expect(r).toMatchObject({ cost: null, cost_kind: "unknown" });
  });

  it("a request that left and got no answer is one «sin dato» row, with no second provider", async () => {
    const l = ledger();
    answers(new Error("socket"));
    await expect(ask("s", "u", { usage: l.usage })).rejects.toThrow("OpenRouter no respondió");
    expect(fetcher).toHaveBeenCalledOnce();
    expect(l.rows()).toEqual([expect.objectContaining({ cost: null, cost_kind: "unknown" })]);
  });

  it("a rejected request is not a charge", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("AI_LOVABLE_FALLBACK", "off");
    const l = ledger();
    answers(reply(BODY, 400));
    await expect(ask("s", "u", { usage: l.usage })).rejects.toThrow();
    expect(l.rows()).toEqual([]);
  });

  it("the Lovable gateway reports no cost", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("LOVABLE_API_KEY", "synthetic-not-a-secret");
    const l = ledger();
    answers(reply(`data: {"type":"response.output_text.delta","delta":"ok"}\n`));
    await expect(ask("s", "u", { usage: l.usage })).resolves.toBe("ok");
    expect(l.rows()).toEqual([expect.objectContaining({ cost: null, cost_kind: "unknown" })]);
  });

  it("lead qualification (own key and Lovable Jev) leaves its row too", async () => {
    const l = ledger();
    answers(
      reply({
        choices: [{ message: { content: JSON.stringify({}) } }],
        usage: { is_byok: false, cost: 0.001 },
      }),
    );
    await askJev({ model: "m", state: {}, questions: {} }, l.usage).catch(() => undefined);
    expect(l.rows()).toEqual([expect.objectContaining({ cost: 0.001, cost_kind: "measured" })]);
    vi.stubEnv("OPENROUTER_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("LOVABLE_API_KEY", "synthetic-not-a-secret");
    answers(reply({ answers: {} }));
    await askJev({ model: "m", state: {}, questions: {} }, l.usage);
    expect(l.rows()).toHaveLength(2);
    expect(l.rows()[1]).toMatchObject({ cost: null, cost_kind: "unknown" });
  });

  it("a refused ledger write keeps the paid answer, unless the caller requires the row", async () => {
    const l = ledger({}, (o) => (o.op === "insert" ? { message: "no" } : null));
    answers(openrouter(), openrouter());
    await expect(ask("s", "u", { usage: l.usage })).resolves.toBe(ANSWER);
    await expect(ask("s", "u", { usage: { ...l.usage, required: true } })).rejects.toThrow(
      "No se pudo registrar el coste de IA",
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  // G1: automatic AI that cannot be recorded would never reach the cap, so it stops.
  it.each([
    ["an answer", () => openrouter({ is_byok: false, cost: 0.02 })],
    ["no answer", () => new Error("socket")],
    ["an answer without a cost", () => openrouter()],
  ])("an automatic call whose row is refused fails (%s)", async (_name, response) => {
    const l = ledger({}, (o) => (o.op === "insert" ? { message: "no" } : null));
    answers(response());
    await expect(ask("s", "u", { usage: { ...l.usage, trigger: "automatic" } })).rejects.toThrow(
      "No se pudo registrar el coste de IA",
    );
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("keeps only counters and cost: no prompt, answer or provider error text (CA9)", async () => {
    const l = ledger();
    answers(openrouter({ is_byok: false, cost: 0.02 }), reply(BODY, 500), gemini());
    await ask(PROMPT, PROMPT, { usage: l.usage });
    await ask(PROMPT, PROMPT, { usage: l.usage });
    const saved = JSON.stringify(l.rows());
    for (const secret of [PROMPT, ANSWER, BODY]) expect(saved).not.toContain(secret);
  });
});

// G6: every way a provider call can end. Only an HTTP rejection is not a charge; the rest leaves a row.
describe("every branch of a provider call", () => {
  const only = (provider: "openrouter" | "gemini" | "lovable") => {
    vi.stubEnv("OPENROUTER_API_KEY", provider === "openrouter" ? "synthetic" : "");
    vi.stubEnv("GEMINI_API_KEY", provider === "gemini" ? "synthetic" : "");
    vi.stubEnv("LOVABLE_API_KEY", provider === "lovable" ? "synthetic" : "");
    vi.stubEnv("AI_LOVABLE_FALLBACK", "off");
  };
  const offline = () => new Error("socket");

  it.each([
    ["gemini", "no answer", offline],
    ["gemini", "an unreadable body", () => reply("<html>")],
    ["openrouter", "an unreadable body", () => reply("<html>")],
    ["openrouter", "an error inside a 200", () => reply({ error: { code: 502 } })],
    ["lovable", "no answer", offline],
    ["lovable", "a 200 with no body", () => new Response(null, { status: 200 })],
  ] as const)("%s, %s: one «sin dato» row", async (provider, _name, response) => {
    only(provider);
    const l = ledger();
    answers(response());
    await expect(ask("s", "u", { usage: l.usage })).rejects.toThrow();
    expect(l.rows()).toEqual([expect.objectContaining({ cost: null, cost_kind: "unknown" })]);
  });

  it("an error inside a 200 that says what it charged keeps the amount", async () => {
    only("openrouter");
    const l = ledger();
    answers(reply({ error: { code: 502 }, usage: { is_byok: false, cost: 0.003 } }));
    await expect(ask("s", "u", { usage: l.usage })).rejects.toThrow();
    expect(l.rows()).toEqual([expect.objectContaining({ cost: 0.003, cost_kind: "measured" })]);
  });

  it.each(["gemini", "openrouter", "lovable"] as const)(
    "%s rejects the request: no row",
    async (provider) => {
      only(provider);
      const l = ledger();
      answers(reply(BODY, 400));
      await expect(ask("s", "u", { usage: l.usage })).rejects.toThrow();
      expect(l.rows()).toEqual([]);
    },
  );

  it("Lovable Jev: no answer is a row, a rejection is not", async () => {
    only("lovable");
    const request = { model: "m", state: {}, questions: {} };
    const l = ledger();
    answers(offline(), reply(BODY, 400));
    await expect(askJev(request, l.usage)).rejects.toThrow();
    await expect(askJev(request, l.usage)).rejects.toThrow();
    expect(l.rows()).toEqual([expect.objectContaining({ cost: null, cost_kind: "unknown" })]);
  });
});

describe("the brake before paying (CA5, D7)", () => {
  it("automatic work over the cap never reaches a provider; a person's request does", async () => {
    const l = ledger(capped);
    await expect(ask("s", "u", { usage: { ...l.usage, trigger: "automatic" } })).rejects.toThrow(
      AiPausedError,
    );
    await expect(
      askJev({ model: "m", state: {}, questions: {} }, { ...l.usage, trigger: "automatic" }),
    ).rejects.toThrow(AiPausedError);
    expect(fetcher).not.toHaveBeenCalled();
    expect(l.rows()).toEqual([]);
    answers(openrouter());
    await expect(ask("s", "u", { usage: l.usage })).resolves.toBe(ANSWER);
  });
});
