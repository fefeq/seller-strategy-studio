// @vitest-environment node
// specs/onboarding-v2 · CA6, CA9, D4, D5, D19 · T2–T5: the reading job keeps what it read in Conocimiento, fails when
// no source could be read, and the spend rules do not change.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolCtx } from "@/lib/agent/tool-kit";

const mocks = vi.hoisted(() => ({
  readSite: vi.fn(),
  extract: vi.fn(),
  download: vi.fn(),
  budget: vi.fn(),
  logUsage: vi.fn(),
  save: vi.fn(async (..._a: unknown[]) => {}),
}));
vi.mock("@/lib/orchestrator/runner", () => ({
  monthBudget: mocks.budget,
  logUsage: mocks.logUsage,
}));
vi.mock("@/lib/setup-extract.server", () => ({
  extractSetupCore: mocks.extract,
  readSite: mocks.readSite,
}));
vi.mock("@/lib/onboarding-knowledge", async (orig) => ({
  ...(await orig<typeof import("@/lib/onboarding-knowledge")>()),
  saveKnowledge: mocks.save,
}));
import { runOnboardingRead } from "@/lib/onboarding.server";

function context() {
  const writes: Record<string, unknown>[] = [];
  const tables: string[] = [];
  const chain = {
    update: (value: Record<string, unknown>) => (writes.push(value), chain),
    upsert: () => chain,
    eq: () => chain,
    then: (resolve: (value: unknown) => void) => resolve({ error: null }),
  };
  // A recording fake implements only the query/storage operations this job uses.
  const db = {
    from: (t: string) => (tables.push(t), chain),
    storage: { from: () => ({ download: mocks.download }) },
  } as unknown as ToolCtx["db"];
  const c = {
    db,
    orgId: "org-a",
    userId: "user-a",
    orgName: "Empresa de prueba",
    roles: ["owner"],
    currency: "EUR",
  };
  return { c, writes, tables };
}
const step = async () => {};
const file = (name: string) => ({ kind: "storage" as const, ref: `org-a/user-a/${name}`, name });
const entries = () => mocks.save.mock.calls[0]?.[2] as { title: string }[] | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.budget.mockResolvedValue({ counted: 0, limit: 0 });
  mocks.readSite.mockResolvedValue("texto de la web ficticia");
  mocks.download.mockImplementation(async (path: string) =>
    path.endsWith("precios-2026.txt")
      ? { data: null, error: new Error("x") }
      : { data: new Blob(["contenido ficticio"]), error: null },
  );
  mocks.extract.mockResolvedValue({
    summary: "Propuesta sintética",
    currency: null,
    positioning: {},
    segments: [],
    icps: [],
    pillars: [],
    target_accounts: [],
    questions: [],
  });
});

describe("the reading keeps what it read", () => {
  it("T5: one entry per source read well; the one that failed leaves none", async () => {
    const f = context();
    await runOnboardingRead(
      f.c,
      {
        url: "empresa-ficticia.example",
        text: "--- Tus respuestas ---\nQué vendo: x\n\nmis notas",
        pasted: "mis notas",
        sources: [file("plan.txt"), file("precios-2026.txt")],
      },
      step,
    );
    expect(mocks.save.mock.calls[0]![1]).toEqual({ orgId: "org-a", userId: "user-a" });
    expect(entries()!.map((e) => e.title)).toEqual([
      "Leído en la puesta en marcha · Web · empresa-ficticia.example",
      "Leído en la puesta en marcha · plan.txt",
      "Leído en la puesta en marcha · Texto pegado",
    ]);
  });

  it("a failure saving to Conocimiento does not lose the reading and logs no content", async () => {
    mocks.save.mockRejectedValueOnce(new Error("texto interno"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = context();
    await expect(
      runOnboardingRead(f.c, { url: "a.example", pasted: "" }, step),
    ).resolves.toMatchObject({ needs_decision: true });
    expect(JSON.stringify(log.mock.calls)).not.toContain("texto");
    log.mockRestore();
  });

  it("T2: when no source can be read the reading fails: no proposal, no entry, no spend", async () => {
    mocks.readSite.mockRejectedValue(new Error("caída"));
    const f = context();
    await expect(
      runOnboardingRead(
        f.c,
        {
          url: "a.example",
          // The three core answers are not a source.
          text: "--- Tus respuestas ---\nQué vendo: x",
          pasted: "",
          sources: [file("precios-2026.txt")],
          depth: "deep",
        },
        step,
      ),
    ).rejects.toThrow("No he podido leer ninguna de tus fuentes");
    expect(mocks.extract).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.logUsage).not.toHaveBeenCalled();
  });

  it("a job queued before `pasted` existed does not count the core answers as a source", async () => {
    mocks.readSite.mockRejectedValue(new Error("caída"));
    const answers =
      "--- Tus respuestas ---\nQué vendo: x\nA quién se lo vendo: y\nCómo lo vendo hoy: z";
    await expect(
      runOnboardingRead(context().c, { url: "a.example", text: answers }, step),
    ).rejects.toThrow("No he podido leer ninguna de tus fuentes");
    expect(mocks.extract).not.toHaveBeenCalled();
    // Pasted text that followed the answers in that old `text` is still a source.
    await expect(
      runOnboardingRead(context().c, { url: "a.example", text: `${answers}\n\nmis notas` }, step),
    ).resolves.toBeTruthy();
  });

  it("T3: a limit above 0 already reached stops before any provider", async () => {
    mocks.budget.mockResolvedValue({ counted: 10, limit: 10 });
    const f = context();
    await expect(runOnboardingRead(f.c, { url: "a.example" }, step)).rejects.toThrow("límite");
    expect(mocks.readSite).not.toHaveBeenCalled();
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it("T4: a limit of 0 or an unreadable spend reads anyway; the cost is logged as the person's", async () => {
    for (const b of [
      { counted: 0, limit: 0 },
      { counted: 0, limit: null, readFailed: true, paused: true },
    ]) {
      vi.clearAllMocks();
      mocks.budget.mockResolvedValue(b);
      mocks.readSite.mockResolvedValue("web");
      mocks.extract.mockResolvedValue({
        summary: "",
        positioning: {},
        segments: [],
        icps: [],
        pillars: [],
        target_accounts: [],
        questions: [],
      });
      const f = context();
      await runOnboardingRead(f.c, { url: "a.example" }, step);
      expect(mocks.extract).toHaveBeenCalled();
      expect(mocks.logUsage).toHaveBeenCalledWith(
        f.c,
        "research_account",
        [{ service: "firecrawl", cost: 0.02 }],
        "manual",
      );
    }
  });
});

describe("F-007 ronda 2 (specs/uat-fede-1): reading again keeps the business lines", () => {
  it("never touches business_lines nor the person's diagnosis", async () => {
    const f = context();
    await runOnboardingRead(f.c, { url: "empresa-ficticia.example", text: "", sources: [] }, step);
    expect(f.tables.length).toBeGreaterThan(0);
    expect(f.tables).not.toContain("business_lines");
    for (const w of f.writes) expect(w).not.toHaveProperty("diagnosis");
  });
});
