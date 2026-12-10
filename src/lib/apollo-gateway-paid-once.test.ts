import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";
import { revealStakeholder, revealToAccount } from "@/lib/apollo-gateway";

// G-003, CA3: what Apollo charged is logged right after the paid call, the phone request is left «pending»
// before any contact is written, and a retry never pays again.

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ upsert: async () => ({ error: null }) }) },
}));

const MATCH = { id: "abc123", name: "Persona Sintética", title: "CEO", email: null };
let calls = 0;

beforeEach(() => {
  calls = 0;
  for (const k of ["APOLLO_API_KEY", "LOVABLE_API_KEY", "APOLLO_WEBHOOK_SECRET"])
    vi.stubEnv(k, "synthetic");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      calls++;
      return new Response(JSON.stringify({ matches: [MATCH] }), { status: 200 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const seed = () => ({
  accounts: [{ id: "acc-1", org_id: "o1", domain: "example.invalid" }],
  stakeholders: [] as Record<string, unknown>[],
});
const failContacts: Fail = (o) =>
  o.table === "stakeholders" && o.op !== "select" ? { message: "write refused" } : null;
const ctx = (db: never) => ({ db, orgId: "o1", userId: "u1", roles: ["ae"], currency: "EUR" });
const reveal = (db: never) =>
  revealToAccount(ctx(db), {
    accountId: "acc-1",
    apolloIds: ["abc123"],
    phone: true,
    webhookBase: "https://example.invalid",
  });

describe("a reveal is paid once", () => {
  it("logs the spend and leaves the phone pending even if the contact write fails", async () => {
    const { db, tables, log } = fakeDb(seed(), { fail: failContacts });
    await expect(reveal(db)).rejects.toThrow();
    expect(tables.integration_usage).toEqual([
      expect.objectContaining({ service: "apollo", need: "find_phone", cost: 0.17 }),
    ]);
    expect(tables.phone_reveals).toEqual([
      expect.objectContaining({ apollo_person_id: "abc123", status: "pending" }),
    ]);
    const writes = log.filter((o) => o.op !== "select").map((o) => o.table);
    expect(writes.indexOf("phone_reveals")).toBeLessThan(writes.indexOf("stakeholders"));
  });

  it("a retry adds the person without calling Apollo again", async () => {
    let broken = true;
    const { db, tables } = fakeDb(seed(), { fail: (o) => (broken ? failContacts(o) : null) });
    await expect(reveal(db)).rejects.toThrow();
    broken = false;
    const r = await reveal(db);
    expect(calls).toBe(1);
    expect(tables.integration_usage).toHaveLength(1);
    expect(r).toEqual([expect.objectContaining({ phone: "pending", created: true })]);
    expect(tables.stakeholders).toEqual([
      expect.objectContaining({ name: "Persona Sintética", account_id: "acc-1" }),
    ]);
    expect(tables.phone_reveals![0]!.stakeholder_id).toBe(r[0]!.stakeholderId);
  });

  it("revealStakeholder: same order, and the retry does not pay", async () => {
    let broken = true;
    const { db, tables } = fakeDb(
      {
        ...seed(),
        stakeholders: [
          { id: "st-1", org_id: "o1", account_id: "acc-1", name: "Persona Sintética" },
        ],
      },
      { fail: (o) => (broken ? failContacts(o) : null) },
    );
    const run = () =>
      revealStakeholder(ctx(db), {
        stakeholderId: "st-1",
        phone: true,
        webhookBase: "https://example.invalid",
      });
    await expect(run()).rejects.toThrow();
    expect(tables.integration_usage).toHaveLength(1);
    broken = false;
    expect((await run()).phone).toBe("pending");
    expect(calls).toBe(1);
  });
});

describe("the pending mobiles are written in one batch", () => {
  const people = ["abc123", "def456", "ghi789"];
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls++;
        const matches = people.map((id, i) => ({ ...MATCH, id, name: `Persona ${i}` }));
        return new Response(JSON.stringify({ matches }), { status: 200 });
      }),
    );
  });
  const revealAll = (db: never) =>
    revealToAccount(ctx(db), {
      accountId: "acc-1",
      apolloIds: people,
      phone: true,
      webhookBase: "https://example.invalid",
    });

  it("one upsert with every match, before any contact", async () => {
    const { db, log } = fakeDb(seed());
    await revealAll(db);
    const upserts = log.filter((o) => o.table === "phone_reveals" && o.op === "upsert");
    expect(upserts).toHaveLength(1);
    expect(upserts[0]!.payload).toHaveLength(3);
    const writes = log.filter((o) => o.op !== "select").map((o) => o.table);
    expect(writes.indexOf("phone_reveals")).toBeLessThan(writes.indexOf("stakeholders"));
  });

  it("a failure on the second person leaves all three pending: the retry pays nothing", async () => {
    let broken = true;
    const { db, tables } = fakeDb(seed(), {
      fail: (o) =>
        broken &&
        o.table === "stakeholders" &&
        (o.payload as { name?: string } | undefined)?.name === "Persona 1"
          ? { message: "write refused" }
          : null,
    });
    await expect(revealAll(db)).rejects.toThrow();
    expect(tables.phone_reveals).toHaveLength(3);
    broken = false;
    await revealAll(db);
    expect(calls).toBe(1);
  });

  it("a refused batch is an error, not silence", async () => {
    const { db, tables } = fakeDb(seed(), {
      fail: (o) => (o.table === "phone_reveals" && o.op === "upsert" ? { message: "no" } : null),
    });
    await expect(revealAll(db)).rejects.toThrow();
    expect(tables.integration_usage).toHaveLength(1);
  });
});
