// specs/bucle-visible D1, D8, D14, D17(2), S5, S6, S11, CA1, CA2, CA7 (T1, T2, T3b, T15, T16): the Monday of one company.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

type Auto = { status: string; created: number };
const review = vi.fn(async (): Promise<Auto> => ({ status: "fresh", created: 0 }));
vi.mock("@/lib/strategy-review-db", () => ({
  executeAutomaticReview: (...a: unknown[]) => review(...(a as [])),
}));
const sent: { chat: string; text: string }[] = [];
vi.mock("@/lib/telegram.server", () => ({
  telegramConfigured: () => true,
  sendText: async (chat: string, text: string) => {
    sent.push({ chat, text });
  },
}));
const mails: { to: string[]; text: string }[] = [];
vi.mock("@/lib/email.server", () => ({
  emailConfigured: () => true,
  sendEmail: async (m: { to: string[]; text: string }) => {
    mails.push(m);
    return { sent: true };
  },
  textToHtml: (_t: string, text: string) => text,
}));
import { runWeeklyReports } from "@/lib/weekly-report.server";
import { loadWeekLine, safeWeekly, WEEKLY_LOCK, weeklyForOrg } from "@/lib/strategy-weekly.server";

const MONDAY_7 = new Date("2026-12-14T07:00:00Z");
const at = (h: number, day = 14) => new Date(`2026-12-${day}T${String(h).padStart(2, "0")}:10:00Z`);
const ORG = "org-a";

const proposal = (over: Record<string, unknown> = {}) => ({
  id: "sug-1",
  org_id: ORG,
  detector: "strategy_segment",
  dedupe_key: "strategy_segment:review:abcd1234",
  status: "pending",
  priority: 2,
  title: "Sube el win rate objetivo de Mid-market",
  body: "b",
  user_id: null,
  created_at: "2026-12-14T06:30:00Z",
  strategy: {
    element: "segment",
    kind: "change",
    action_type: "strategy_change",
    evidence: [{ table: "segments", id: "s1", label: "Segmento", link: "/strategy?tab=motions" }],
    evidence_level: "low",
    sample_size: 1,
    fingerprint: "f",
    change: { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } },
    why: { happened: ["x"], if_accepted: "y", before: { win_rate_target: 25 } },
  },
  ...over,
});

function world(extra: Record<string, Record<string, unknown>[]> = {}) {
  return fakeDb(
    {
      organizations: [
        { id: ORG, name: "Empresa Demo", currency: "EUR", archived_at: null, created_at: "1" },
      ],
      org_members: [
        { org_id: ORG, user_id: "u-owner", role: "owner" },
        { org_id: ORG, user_id: "u-sl", role: "sales_leader" },
        { org_id: ORG, user_id: "u-ae", role: "ae" },
      ],
      profiles: [
        { id: "u-owner", email: "owner@example.test" },
        { id: "u-sl", email: "sl@example.test" },
        { id: "u-ae", email: "ae@example.test" },
      ],
      channel_links: [
        { user_id: "u-owner", chat_id: "c-owner", channel: "telegram", daily_digest: true },
        { user_id: "u-ae", chat_id: "c-ae", channel: "telegram", daily_digest: true },
      ],
      suggestions: [],
      job_locks: [],
      strategy_changes: [],
      ...extra,
    },
    { unique: { suggestions: ["org_id", "dedupe_key"] } },
  );
}
const report = (w: ReturnType<typeof world>) =>
  (w.tables.suggestions ?? []).filter((s) => s.detector === "weekly_report");

beforeEach(() => {
  review.mockReset();
  review.mockResolvedValue({ status: "fresh", created: 1 });
  sent.length = 0;
  mails.length = 0;
});

describe("weeklyForOrg", () => {
  it("on Monday from 06 UTC: one review, one report, delivered once; running again repeats nothing (CA1, T1)", async () => {
    const w = world({ suggestions: [proposal()] });
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    await weeklyForOrg(w.db, ORG, at(8));
    expect(review).toHaveBeenCalledTimes(1);
    expect(report(w)).toHaveLength(1);
    expect(mails).toHaveLength(1);
    expect(sent).toHaveLength(1);
    expect(w.tables.job_locks!.find((l) => l.name === WEEKLY_LOCK(ORG))).toMatchObject({
      paused_reason: "fresh",
      locked_until: null,
    });
  });
  it.each([
    ["Tuesday", at(9, 15)],
    ["Sunday", at(9, 13)],
    ["Monday before 06", at(5)],
  ])("does nothing on %s", async (_l, when) => {
    const w = world();
    await weeklyForOrg(w.db, ORG, when);
    expect(review).not.toHaveBeenCalled();
    expect(report(w)).toHaveLength(0);
  });
  it("mail and Telegram go only to Owner and Sales Leader, with the proposal and its link (CA7, D14, T15)", async () => {
    const w = world({
      suggestions: [proposal()],
      strategy_changes: [
        {
          org_id: ORG,
          status: "applied",
          target_table: "icp_profiles",
          applied_at: "2026-12-08T10:00:00Z",
        },
        {
          org_id: ORG,
          status: "applied",
          target_table: "positioning",
          applied_at: "2026-12-05T10:00:00Z",
        },
      ],
    });
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(mails[0]!.to.sort()).toEqual(["owner@example.test", "sl@example.test"]);
    const mail = mails[0]!.text;
    expect(mail).toContain("Cambiaste tu ICP el 8 dic.");
    // Eight days ago: not in the report.
    expect(mail).not.toContain("Posicionamiento");
    expect(mail).toContain("Proponemos:");
    expect(mail).toContain("Win rate objetivo: 25 → 30");
    expect(mail).toContain("/inbox?item=s%3Asug-1");
    expect(sent.map((s) => s.chat)).toEqual(["c-owner"]);
    expect(sent[0]!.text).toContain("Proponemos: Sube el win rate objetivo de Mid-market");
  });
  it("the stored body every member reads has no proposal, no «Cambiaste», no price (D14, S6, T16)", async () => {
    const w = world({
      suggestions: [
        proposal(),
        proposal({
          id: "sug-price",
          detector: "strategy_product_price",
          dedupe_key: "strategy_product_price:price:review:ffff0000",
          title: "Sube el precio del plan",
        }),
      ],
      strategy_changes: [
        {
          org_id: ORG,
          status: "applied",
          target_table: "products",
          applied_at: "2026-12-10T10:00:00Z",
        },
      ],
    });
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    const body = String(report(w)[0]!.body);
    for (const t of ["Proponemos", "Cambiaste", "precio", "Productos", "inbox?item"])
      expect(body).not.toContain(t);
  });
  it("reads the proposals from the database: one created before Monday is not «new» (S11)", async () => {
    const w = world({
      suggestions: [proposal({ id: "old", title: "Vieja", created_at: "2026-12-10T10:00:00Z" })],
    });
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(mails[0]!.text).not.toContain("Vieja");
    expect(mails[0]!.text).toContain("La revisión del lunes no propone cambios esta semana.");
  });
  it("with the AI cap reached the report goes out and says why (CA2, T2)", async () => {
    review.mockResolvedValue({ status: "paused_cap", created: 0 });
    const w = world();
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(report(w)).toHaveLength(1);
    expect(mails[0]!.text).toContain("La revisión de estrategia espera: se llegó al tope de IA.");
    expect(sent[0]!.text).toContain("se llegó al tope de IA");
  });
  it("a provider failure retries the next hour until 12 UTC, then the report says it did not run (D17, T3b)", async () => {
    review.mockResolvedValue({ status: "error", created: 0 });
    const w = world();
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(report(w)).toHaveLength(0);
    await weeklyForOrg(w.db, ORG, at(11));
    expect(report(w)).toHaveLength(0);
    await weeklyForOrg(w.db, ORG, at(12));
    expect(review).toHaveBeenCalledTimes(3);
    expect(report(w)).toHaveLength(1);
    expect(mails[0]!.text).toContain("La revisión de estrategia no corrió esta semana.");
    expect(mails[0]!.text).not.toMatch(/error|provider|proveedor/i);
  });
  it("a lease held by another run means nothing is done twice", async () => {
    const w = world({
      job_locks: [
        { name: WEEKLY_LOCK(ORG), locked_until: "2026-12-14T07:05:00Z", last_run_at: null },
      ],
    });
    const r = await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(r.skipped).toBe("locked");
    expect(review).not.toHaveBeenCalled();
  });
});

describe("runWeeklyReports without Inngest (S5)", () => {
  it("at most 3 reviews per run; the rest wait for the next hour, and after 12 UTC go out without one", async () => {
    const orgs = ["o1", "o2", "o3", "o4", "o5"].map((id, i) => ({
      id,
      name: id,
      currency: "EUR",
      archived_at: null,
      created_at: String(i),
    }));
    const w = world({ organizations: orgs });
    await runWeeklyReports(w.db, MONDAY_7);
    expect(review).toHaveBeenCalledTimes(3);
    expect(report(w)).toHaveLength(3);
    await runWeeklyReports(w.db, at(8));
    expect(review).toHaveBeenCalledTimes(5);
    expect(report(w)).toHaveLength(5);
  });
  it("from 12 UTC a company still waiting gets its report with «no corrió»", async () => {
    const orgs = ["o1", "o2", "o3", "o4"].map((id, i) => ({
      id,
      name: id,
      currency: "EUR",
      archived_at: null,
      created_at: String(i),
    }));
    const w = world({ organizations: orgs });
    await runWeeklyReports(w.db, at(12));
    expect(review).toHaveBeenCalledTimes(3);
    expect(report(w)).toHaveLength(4);
    expect(w.tables.job_locks!.find((l) => l.name === WEEKLY_LOCK("o4"))).toMatchObject({
      paused_reason: "not_run",
    });
  });
});

describe("loadWeekLine (D10, T21)", () => {
  it("this week's proposals with one line of «Esto pasó»; another company's never counts", async () => {
    const w = world({
      suggestions: [proposal(), proposal({ id: "sug-x", org_id: "org-b", title: "Ajena" })],
      segments: [{ id: "s1", org_id: ORG, name: "Mid-market" }],
      deals: [
        { org_id: ORG, segment_id: "s1", created_at: "2026-12-12T10:00:00Z" },
        { org_id: ORG, segment_id: "s1", created_at: "2026-12-01T10:00:00Z" },
        { org_id: "org-b", segment_id: "s1", created_at: "2026-12-12T10:00:00Z" },
      ],
      leads: [],
    });
    const line = await loadWeekLine(w.db, ORG, at(9));
    expect(line).toEqual({
      kind: "proposals",
      happened: ["Mid-market: 1 deal nuevo (igual que la semana pasada)"],
      first: { key: "s:sug-1", link: "/inbox?item=s%3Asug-1", title: proposal().title },
      more: 0,
    });
  });
  it("without proposals, the state of this week; none before it settled", async () => {
    const w = world({ segments: [], deals: [], leads: [] });
    expect(await loadWeekLine(w.db, ORG, at(9))).toBeNull();
    w.tables.job_locks!.push({
      name: WEEKLY_LOCK(ORG),
      last_run_at: "2026-12-14T07:00:00Z",
      paused_reason: "paused_cap",
    });
    expect(await loadWeekLine(w.db, ORG, at(9))).toMatchObject({
      kind: "status",
      status: "paused_cap",
    });
  });
});

describe("ronda 2 (R1, R2, R6)", () => {
  it("R1: an unreadable answer already cost: it is not retried, the report says it did not run", async () => {
    review.mockResolvedValue({ status: "invalid", created: 0 });
    const w = world();
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    await weeklyForOrg(w.db, ORG, at(8));
    expect(review).toHaveBeenCalledTimes(1);
    expect(report(w)).toHaveLength(1);
    expect(mails[0]!.text).toContain("La revisión de estrategia no corrió esta semana.");
  });
  it("R1: at most 3 provider attempts per company and Monday, even before 12 UTC", async () => {
    review.mockResolvedValue({ status: "error", created: 0 });
    const w = world();
    for (const h of [7, 8, 9, 10, 11]) await weeklyForOrg(w.db, ORG, at(h));
    expect(review).toHaveBeenCalledTimes(3);
    expect(report(w)).toHaveLength(1);
    expect(w.tables.job_locks!.find((l) => l.name === WEEKLY_LOCK(ORG))).toMatchObject({
      paused_reason: "not_run",
    });
  });
  it("R1: the attempts of last Monday do not count this one", async () => {
    review.mockResolvedValue({ status: "error", created: 0 });
    const w = world({
      job_locks: [
        { name: WEEKLY_LOCK(ORG), last_run_at: "2026-12-07T09:00:00Z", paused_reason: "attempt:3" },
      ],
    });
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(review).toHaveBeenCalledTimes(1);
    expect(report(w)).toHaveLength(0);
  });
  it("R6: an unreadable spend is retried until 12 UTC, then «no corrió» with its reason", async () => {
    review.mockResolvedValue({ status: "paused_unread", created: 0 });
    const w = world();
    await weeklyForOrg(w.db, ORG, MONDAY_7);
    expect(report(w)).toHaveLength(0);
    await weeklyForOrg(w.db, ORG, at(12));
    expect(report(w)).toHaveLength(1);
    expect(mails[0]!.text).toContain(
      "La revisión de estrategia no corrió esta semana: no pude leer el gasto de IA.",
    );
  });
  it("R2: a failing Monday never throws out of the org-maintenance step", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const out = await safeWeekly(async () => {
      throw new Error("boom secreto");
    });
    expect(out).toEqual({
      skipped: "error",
      reviewed: false,
      created: false,
      telegram: 0,
      email: 0,
    });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("secreto");
    vi.restoreAllMocks();
  });
});
