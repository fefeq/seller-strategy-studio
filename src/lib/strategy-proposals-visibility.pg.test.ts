// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in strategy-f0.pg.test.ts */
// specs/bucle-visible D18 (O1 of Oli), migration 0126: a strategy proposal with a change is read, updated and decided only
// by who may accept it, in the database too. In-process Postgres (PGlite), fictional companies; never a real database.
// suggestions and deals are replicas (columns and policies of 0007), as in strategy-changes-permissions.pg.test.ts.
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, migrate, seed, U } from "@/test/pg-harness";

const FILE = "0126_strategy_proposals_visibility.sql";
const SL = "00000000-0000-4000-8000-0000000000a3";
const DESK = "00000000-0000-4000-8000-0000000000a4";
const SDR = "00000000-0000-4000-8000-0000000000a5";

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string;
const rows = async (sql: string, params?: unknown[]) =>
  (await db.query(sql, params)).rows as Record<string, any>[];
const asUser = (uid: string | null, sql: string, params?: unknown[]) =>
  as(db, uid, () => rows(sql, params));
const one = async (sql: string, params?: unknown[]) => (await rows(sql, params))[0]!;

let seq = 0;
type Kind = "segment" | "products" | "manual" | "experiment" | "price";
const suggestion = async (kind: Kind, status = "pending") => {
  const change =
    kind === "segment"
      ? { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } }
      : kind === "products" || kind === "price"
        ? { table: "products", op: "update", id: "p1", values: { description: "Nuevo" } }
        : kind === "experiment"
          ? { table: "segments", op: "update", id: "s1", values: { notes: "x" } }
          : null;
  const meta = {
    element:
      kind === "experiment"
        ? "experiment"
        : change?.table === "products"
          ? "product_price"
          : "segment",
    kind: "change",
    evidence: [{ table: "deals", id: "d1", label: "Deal 1", link: "/deals?deal=d1" }],
    evidence_level: "low",
    sample_size: 1,
    action_type: kind === "experiment" ? "experiment" : "strategy_change",
    fingerprint: "abc12345",
    ...(change ? { change } : {}),
  };
  const detector = meta.element === "product_price" ? "strategy_product_price" : "strategy_segment";
  const key =
    kind === "price"
      ? `strategy_product_price:price:review:${++seq}`
      : `${detector}:review:${++seq}`;
  return (
    await one(
      `insert into suggestions (org_id, user_id, detector, dedupe_key, title, strategy, status)
       values ($1,null,$2,$3,'t',$4::jsonb,$5) returning id`,
      [A, detector, key, JSON.stringify(meta), status],
    )
  ).id as string;
};
const sees = async (uid: string, id: string) =>
  (await asUser(uid, "select id from suggestions where id = $1", [id])).length === 1;
const updates = async (uid: string, id: string) =>
  (await asUser(uid, "update suggestions set updated_at = now() where id = $1 returning id", [id]))
    .length === 1;
const decide = (uid: string | null, id: string, what: string, by: string) =>
  asUser(uid, `select public.decide_strategy_suggestion($1,$2,$3,null,null,$4) as status`, [
    id,
    A,
    what,
    by,
  ]);
const statusOf = async (id: string) =>
  (await one("select status from suggestions where id = $1", [id])).status as string;

beforeAll(async () => {
  db = await build();
  ({ A } = await seed(db));
  await db.exec(`
    insert into org_members (org_id, user_id, role) values ('${A}','${SL}','sales_leader'),('${A}','${DESK}','deal_desk'),('${A}','${SDR}','sdr');
    insert into profiles (id, current_org_id) values ('${SL}','${A}'),('${DESK}','${A}'),('${SDR}','${A}');
    grant all on public.org_members to service_role;
    create table public.suggestions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id) on delete cascade, user_id uuid,
      detector text not null, dedupe_key text not null, priority int not null default 2, title text not null,
      body text not null default '', link text, action jsonb,
      status text not null default 'pending' check (status in ('pending','approved','snoozed','dismissed','resolved')),
      snoozed_until timestamptz, notified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
      unique (org_id, dedupe_key));
    create table public.agent_pending_actions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null, user_id uuid not null,
      status text not null default 'pending', result text not null default '', decided_at timestamptz);
    grant select, insert, update on public.suggestions to authenticated;
    grant all on public.suggestions, public.agent_pending_actions to service_role;
    alter table public.suggestions enable row level security;
    create policy "org read" on public.suggestions for select to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid()));
    create policy "org insert" on public.suggestions for insert to authenticated with check (public.is_org_member(org_id));
    create policy "org update" on public.suggestions for update to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid())) with check (public.is_org_member(org_id));
    create table public.deals (id uuid primary key default gen_random_uuid(), org_id uuid default public.current_org(), name text);
    create table public.products (id uuid primary key, org_id uuid not null, name text not null, price numeric not null default 0, active boolean not null default true);
    create table public.play_states (org_id uuid, play_id text, enabled boolean);
  `);
  await migrate(db, [
    "0013_suggestions_team_visibility.sql",
    "0068_strategic_suggestions_and_loss_reason.sql",
    "0070_strategy_execution.sql",
    "0073_strategy_decisions_guard.sql",
    "0087_price_suggestions_and_blocked_plays_guard.sql",
    "0118_suggestions_action_column_grants.sql",
    "0122_strategy_changes_permissions.sql",
    FILE,
  ]);
}, 60_000);

describe("D18: a proposal with a change, in the database", () => {
  it("the migration can run again", async () => {
    await expect(migrate(db, [FILE])).resolves.not.toThrow();
  });
  it.each([
    ["an AE", U.aeA],
    ["an SDR", SDR],
  ])("%s neither reads nor updates one", async (_n, uid) => {
    const id = await suggestion("segment");
    expect(await sees(uid, id)).toBe(false);
    expect(await updates(uid, id)).toBe(false);
  });
  it.each([
    ["the Owner", U.ownerA],
    ["the Sales Leader", SL],
  ])("%s reads and updates one", async (_n, uid) => {
    const id = await suggestion("segment");
    expect(await sees(uid, id)).toBe(true);
    expect(await updates(uid, id)).toBe(true);
  });
  it("Deal Desk only the ones about products", async () => {
    const seg = await suggestion("segment");
    const prod = await suggestion("products");
    expect(await sees(DESK, seg)).toBe(false);
    expect(await updates(DESK, seg)).toBe(false);
    expect(await sees(DESK, prod)).toBe(true);
    expect(await updates(DESK, prod)).toBe(true);
  });
  it("suggestions without a change and experiments are read by everybody, as before", async () => {
    const manual = await suggestion("manual");
    const exp = await suggestion("experiment");
    for (const uid of [U.aeA, SDR, DESK, SL]) {
      expect(await sees(uid, manual)).toBe(true);
      expect(await sees(uid, exp)).toBe(true);
    }
  });
  it("prices (0087) do not change: an AE still does not read one, Deal Desk does", async () => {
    const id = await suggestion("price");
    expect(await sees(U.aeA, id)).toBe(false);
    expect(await sees(DESK, id)).toBe(true);
  });
});

describe("D18: decide_strategy_suggestion checks the role for the three decisions", () => {
  it.each(["accept", "dismiss", "postpone"])(
    "an AE or SDR cannot %s one, signed in or through the privileged client",
    async (what) => {
      for (const uid of [U.aeA, SDR]) {
        const id = await suggestion("segment");
        // With the session RLS hides the row: the function finds nothing and answers NULL, without an error.
        expect((await decide(uid, id, what, uid))[0]!.status).toBeNull();
        await expect(decide(null, id, what, uid)).rejects.toThrow(/does not decide/);
        expect(await statusOf(id)).toBe("pending");
        expect(
          await rows("select 1 from strategy_decisions where suggestion_id = $1", [id]),
        ).toHaveLength(0);
      }
    },
  );
  it("Deal Desk cannot dismiss one about a segment through the privileged client", async () => {
    const id = await suggestion("segment");
    await expect(decide(null, id, "dismiss", DESK)).rejects.toThrow(/does not decide/);
    expect(await statusOf(id)).toBe("pending");
  });
  it.each([
    ["the Owner", U.ownerA, "segment"],
    ["the Sales Leader", SL, "segment"],
    ["Deal Desk", DESK, "products"],
  ] as const)("%s dismisses and postpones one", async (_n, uid, kind) => {
    const a = await suggestion(kind);
    expect((await decide(uid, a, "dismiss", uid))[0]!.status).toBe("dismissed");
    const b = await suggestion(kind);
    expect((await decide(uid, b, "postpone", uid))[0]!.status).toBe("snoozed");
  });
  it("a suggestion without a change is still postponed or dismissed by an AE, as before", async () => {
    const id = await suggestion("manual");
    expect((await decide(U.aeA, id, "dismiss", U.aeA))[0]!.status).toBe("dismissed");
  });
});

describe("round 4 (Oli): what 0126 leaves alone", () => {
  it("the service role (bypasses RLS) inserts a segment proposal with a change and updates its status", async () => {
    const meta = {
      element: "segment",
      kind: "change",
      evidence: [{ table: "deals", id: "d1", label: "Deal 1", link: "/deals?deal=d1" }],
      evidence_level: "low",
      sample_size: 1,
      action_type: "strategy_change",
      fingerprint: "abc12345",
      change: { table: "segments", op: "update", id: "s1", values: { win_rate_target: 30 } },
    };
    const [row] = await asUser(
      null,
      `insert into suggestions (org_id, detector, dedupe_key, title, strategy)
       values ($1,'strategy_segment',$2,'t',$3::jsonb) returning id`,
      [A, `strategy_segment:review:svc${++seq}`, JSON.stringify(meta)],
    );
    const updated = await asUser(
      null,
      "update suggestions set status = 'dismissed' where id = $1 returning status",
      [row!.id],
    );
    expect(updated).toEqual([{ status: "dismissed" }]);
  });
  it("a row with strategy NULL stays visible to an AE", async () => {
    const [row] = await rows(
      `insert into suggestions (org_id, detector, dedupe_key, title) values ($1,'weekly_report',$2,'t') returning id`,
      [A, `edge${++seq}`],
    );
    expect(await sees(U.aeA, row!.id)).toBe(true);
  });
  it("a strategy row with «change»: null stays visible to an AE", async () => {
    const meta = {
      element: "segment",
      kind: "change",
      evidence: [{ table: "deals", id: "d1", label: "Deal 1", link: "/deals?deal=d1" }],
      evidence_level: "low",
      sample_size: 1,
      action_type: "strategy_change",
      fingerprint: "abc12345",
      change: null,
    };
    const [row] = await rows(
      `insert into suggestions (org_id, detector, dedupe_key, title, strategy)
       values ($1,'strategy_segment',$2,'t',$3::jsonb) returning id`,
      [A, `strategy_segment:review:edge${++seq}`, JSON.stringify(meta)],
    );
    expect(await sees(U.aeA, row!.id)).toBe(true);
  });
  it("Deal Desk accepts one about products through the privileged client", async () => {
    const id = await suggestion("products");
    expect((await decide(null, id, "accept", DESK))[0]!.status).toBe("approved");
    expect(
      await rows("select decided_by from strategy_decisions where suggestion_id = $1", [id]),
    ).toEqual([{ decided_by: DESK }]);
  });
});
