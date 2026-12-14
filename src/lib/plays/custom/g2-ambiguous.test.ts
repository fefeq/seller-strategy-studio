// @vitest-environment node
// specs/tanda-detalles-fede CA5 (F-018): a competitor name G2 cannot settle, in a play's reviews step, does not fail
// dry: the play says what happened and asks for the G2 link, which the step then reads. Fictional data, no network.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { G2ChoiceNeeded, G2NotFound } from "@/lib/apify";
import type { Db } from "@/lib/org-data";
import type { Proposal } from "./propose";

const fake = vi.hoisted(() => ({ source: vi.fn() }));
vi.mock("./sources.server", () => ({
  runtimeServices: () => ["apify"],
  readStepSource: fake.source,
}));
vi.mock("./measured-ai.server", () => ({ selectSignals: vi.fn() }));
import { runActiveCustomPlays } from "./adapters.server";
import { checkCustomControl } from "./controls";
import { pauseNote } from "./execution";
import { g2LinkIn, splitCompetitors } from "./library";

const proposal: Proposal = {
  name: "Sintético",
  trigger: "Cambio de proveedor",
  window: { backDays: 60, forwardDays: 0 },
  steps: [{ n: 1, source: "reviews", question: "Reseñas", returns: ["event_date"] }],
  message: { claims: [{ text: "Cambio", step: 1 }], built: "Comparación", ask: "¿Lo vemos?" },
  test: { n: 20, k: 2, base: 20 },
  verifiedOnly: false,
};

/** One active play, `alternative` as the declared competitor; records what gets written. */
function fakeDb(alternative: string) {
  const writes: { table: string; row: Record<string, unknown> }[] = [];
  const play = {
    id: "play",
    status: "activo",
    name: "Sintético",
    verified_only: false,
    definition: proposal,
  };
  const tables: Record<string, unknown> = {
    organizations: { archived_at: null },
    org_members: [{ user_id: "user" }],
    positioning: { competitive_alternative: alternative },
    custom_play_runs: [],
    custom_play_steps: [],
    integration_usage: [],
    accounts: [],
    deals: [],
    account_plans: [],
  };
  const from = (table: string) => {
    let single = false;
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "in", "order", "limit", "range", "gte", "upsert"])
      q[m] = () => q;
    q.maybeSingle = () => {
      single = true;
      return q;
    };
    q.update = (row: Record<string, unknown>) => {
      writes.push({ table, row });
      return q;
    };
    q.then = (resolve: (v: unknown) => unknown) => {
      const data = table === "custom_plays" ? (single ? play : [play]) : (tables[table] ?? null);
      return Promise.resolve({ data, error: null }).then(resolve);
    };
    return q;
  };
  const rpc = async (name: string) => ({
    data:
      name === "commit_custom_play_step" ? { step: 1, evidenceCount: 0, suggestionCount: 0 } : true,
    error: null,
  });
  return { db: { from, rpc } as unknown as Db, writes };
}
const pauseWritten = (writes: { table: string; row: Record<string, unknown> }[]) =>
  writes.find((w) => w.table === "custom_plays" && w.row.execution_pause)?.row.execution_pause;

beforeEach(() => {
  // Braces matter: a function returned from beforeEach would run as its cleanup.
  fake.source.mockReset();
});

describe("ambiguous competitor in a play step", () => {
  it.each([
    ["several candidates", new G2ChoiceNeeded("Acme", [{ name: "Acme CRM", url: "u" }])],
    ["no candidate", new G2NotFound()],
  ])("%s: the pause says so and asks for the G2 link", async (_, error) => {
    fake.source.mockRejectedValue(error);
    const { db, writes } = fakeDb("Acme");
    await runActiveCustomPlays(db, "org");
    expect(pauseWritten(writes)).toBe("competitor_ambiguous");
    expect(pauseNote("competitor_ambiguous")).toMatch(/G2.*Pega la URL/s);
  });
  it("such a play cannot be switched back on, and says what to do", () => {
    const r = checkCustomControl(["owner"], "pausado", "competitor_ambiguous", true);
    expect(r.ok ? "" : r.reason).toMatch(/crea uno nuevo/);
  });
  it("any other failure stays «uncertain»", async () => {
    fake.source.mockRejectedValue(new Error("Failed to fetch"));
    const { db, writes } = fakeDb("Acme");
    await runActiveCustomPlays(db, "org");
    expect(pauseWritten(writes)).toBe("uncertain");
  });
  it("a pasted G2 link is what the reviews step reads", async () => {
    fake.source.mockResolvedValue({ signals: [], usage: [] });
    const { db } = fakeDb("Acme https://www.g2.com/products/acme-crm/reviews");
    await runActiveCustomPlays(db, "org");
    expect(fake.source.mock.calls[0]![1].question).toBe(
      "https://www.g2.com/products/acme-crm/reviews",
    );
  });
  it("a link pasted next to the second competitor is never read as the first one's", async () => {
    fake.source.mockResolvedValue({ signals: [], usage: [] });
    const { db } = fakeDb("Acme, Beta https://g2.com/products/beta-crm");
    await runActiveCustomPlays(db, "org");
    expect(fake.source.mock.calls[0]![1].question).toBe("Acme");
  });
  it.each([
    ["Acme https://g2.com/products/a-crm, Beta", "a-crm"],
    ["Acme (https://g2.com/products/a-crm), Beta", "a-crm"],
    ["https://g2.com/products/a-crm Acme, Beta", "a-crm"],
    ["Acme\nhttps://g2.com/products/a-crm", "a-crm"],
    ["g2.com/products/a-crm", "a-crm"],
    // Several competitors and the link not beside the first: whose it is cannot be told.
    ["Acme, Beta https://g2.com/products/b-crm", null],
    ["Acme, Beta, https://g2.com/products/a-crm", null],
    ["https://g2.com/products/a-crm, Acme, Beta", null],
  ])("whose link is it: %j", (raw, slug) => {
    expect(g2LinkIn(raw)).toBe(slug && `https://www.g2.com/products/${slug}/reviews`);
  });
  it("brackets around a link leave no trace in the name", () => {
    expect(splitCompetitors("Acme (https://g2.com/products/a-crm), Beta")).toEqual([
      "Acme",
      "Beta",
    ]);
  });
  it("the link does not break the competitor names apart", () => {
    expect(splitCompetitors("Acme https://www.g2.com/products/acme-crm/reviews, Otra")).toEqual([
      "Acme",
      "Otra",
    ]);
    expect(splitCompetitors("g2.com/products/acme-crm")).toEqual(["acme-crm"]);
  });
});
