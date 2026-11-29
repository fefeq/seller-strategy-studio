import { describe, expect, it } from "vitest";
import {
  SHIELD,
  accountsNeeded,
  buildBrief,
  buildOutput,
  canApprove,
  nextQuestion,
  normalizeUrl,
  parseGoal,
  pendingQuestions,
  pickTier1,
  validateEntry,
  type AccountInput,
} from "@/lib/onboarding-fast";

const GOAL = "conseguir 10 demos con CTOs de fintech en España";
const acc = (name: string, o: Partial<AccountInput> = {}): AccountInput => ({
  name,
  domain: `${name.toLowerCase()}.example`,
  industry: "Fintech",
  country: "ES",
  tier: "B",
  abm_tier: null,
  is_target: false,
  ...o,
});

describe("normalizeUrl", () => {
  it("accepts bare domains and strips www and paths", () => {
    expect(normalizeUrl("www.Acme.com/precios")).toEqual({
      ok: true,
      host: "acme.com",
      url: "https://acme.com",
    });
  });
  it("rejects junk, ips, local hosts and other protocols", () => {
    for (const t of ["", "acme", "a b.com", "http://127.0.0.1", "foo.local", "ftp://acme.com"])
      expect(normalizeUrl(t).ok).toBe(false);
  });
});

describe("parseGoal", () => {
  it("reads quantity, outcome, buyer, industry and region", () => {
    expect(parseGoal(GOAL)).toEqual({
      quantity: 10,
      outcome: "demos",
      buyer: "CTOs",
      industry: "fintech",
      region: "España",
    });
  });
  it("leaves unknowns null", () => {
    expect(parseGoal("más reuniones")).toEqual({
      quantity: null,
      outcome: "reuniones",
      buyer: null,
      industry: null,
      region: null,
    });
  });
});

describe("validateEntry", () => {
  it("asks for a url and a real goal", () => {
    expect(validateEntry({ url: "", goal: "hola" })).toHaveLength(2);
    expect(validateEntry({ url: "acme.com", goal: GOAL })).toEqual([]);
  });
});

describe("1×1 interview", () => {
  const entry = { url: "acme.com", goal: GOAL };
  it("skips everything the goal already resolves", () => {
    expect(nextQuestion(entry, {})).toBeNull();
    expect(canApprove(entry, {})).toBe(true);
  });
  it("asks one at a time, in order, never more than 3", () => {
    const e = { url: "acme.com", goal: "conseguir 5 reuniones con alguien" };
    const vague = { url: "acme.com", goal: "quiero vender más cosas este año" };
    expect(pendingQuestions(vague)).toBe(3);
    expect(nextQuestion(vague, {})?.key).toBe("buyer");
    expect(nextQuestion(vague, { buyer: "CTOs" })?.key).toBe("industry");
    expect(nextQuestion(vague, { buyer: "CTOs", industry: "SaaS" })?.key).toBe("region");
    expect(canApprove(vague, { buyer: "CTOs", industry: "SaaS" })).toBe(false);
    expect(canApprove(vague, { buyer: "CTOs", industry: "SaaS", region: "España" })).toBe(true);
    expect(pendingQuestions(e)).toBeLessThanOrEqual(3);
  });
  it("ignores blank answers", () => {
    const vague = { url: "acme.com", goal: "quiero vender más cosas este año" };
    expect(nextQuestion(vague, { buyer: "   " })?.key).toBe("buyer");
  });
  it("merges answers into the brief without overriding the goal", () => {
    const b = buildBrief(
      { url: "https://www.acme.com", goal: "conseguir 10 demos con CTOs" },
      { industry: "SaaS", buyer: "otro" },
    );
    expect(b).toMatchObject({ host: "acme.com", buyer: "CTOs", industry: "SaaS", region: null });
  });
});

describe("pickTier1", () => {
  it("ranks 1:1 ABM, then tier A, then targets, max 3, dropping the rest", () => {
    const list = [
      acc("D"),
      acc("C", { is_target: true }),
      acc("B", { tier: "A" }),
      acc("A", { abm_tier: "1:1" }),
      acc("E", { is_target: true }),
    ];
    expect(pickTier1(list).map((a) => a.name)).toEqual(["A", "B", "C"]);
  });
});

describe("buildOutput", () => {
  const brief = buildBrief({ url: "acme.com", goal: GOAL }, {});
  const out = buildOutput(brief, [
    acc("Lumen", { abm_tier: "1:1" }),
    acc("Atlas", { tier: "A" }),
    acc("Faro", { is_target: true }),
    acc("Otra"),
  ]);
  it("gives three labelled hypotheses, one of each", () => {
    expect(out.hypotheses.map((h) => h.label)).toEqual(["HECHO", "INFERENCIA", "SUPUESTO"]);
  });
  it("states the uncomfortable diagnosis with the numbers", () => {
    expect(accountsNeeded(10)).toBe(100);
    expect(out.diagnosis).toContain("100 cuentas");
    expect(out.diagnosis).toContain("3 cuentas Tier 1");
  });
  it("drafts for the first 3 Tier 1 accounts that never send on their own", () => {
    expect(out.drafts.map((d) => d.account)).toEqual(["Lumen", "Atlas", "Faro"]);
    expect(out.shield).toBe(SHIELD);
    for (const d of out.drafts) {
      expect(d.status).toBe("borrador");
      expect(d.sendsAutomatically).toBe(false);
      expect(d.body).toContain(d.account);
    }
  });
  it("is honest with no accounts or no number", () => {
    const none = buildOutput(
      buildBrief({ url: "acme.com", goal: "quiero vender más cosas" }, {}),
      [],
    );
    expect(none.drafts).toEqual([]);
    expect(none.diagnosis).toContain("no tiene un número");
    expect(buildOutput(brief, []).diagnosis).toContain("no tienes cuentas Tier 1");
  });
  it("speaks neutral Spanish (tú), never voseo", () => {
    const text = JSON.stringify(out);
    expect(text).not.toMatch(/\b(vos|tenés|querés|podés|sos)\b/i);
  });
});

describe("Demo GTM sample", () => {
  it("runs end to end with the demo dataset: 1 question, approvable, 3 Tier 1 drafts", async () => {
    const { DEMO_FAST_ONBOARDING, buildDemoData } = await import("@/lib/demo-mode");
    const entry = { url: DEMO_FAST_ONBOARDING.url, goal: DEMO_FAST_ONBOARDING.goal };
    expect(pendingQuestions(entry)).toBe(1);
    expect(canApprove(entry, {})).toBe(false);
    const answers = { ...DEMO_FAST_ONBOARDING.answers };
    expect(canApprove(entry, answers)).toBe(true);
    const rows = (buildDemoData() as unknown as { accounts: AccountInput[] }).accounts;
    const out = buildOutput(buildBrief(entry, answers), rows);
    expect(out.drafts).toHaveLength(3);
    expect(out.drafts.map((d) => d.account)).toContain("Lumen Analytics");
  });
});
