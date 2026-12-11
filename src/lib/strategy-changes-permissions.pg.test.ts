// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in strategy-f0.pg.test.ts */
// specs/cola-unica D26 (O-012, O-013, O-014), migration 0122: who may create and read a pending strategy change. Runs on an
// in-process Postgres (PGlite) with two fictional companies and never touches a real database. suggestions and deals are
// replicas (columns and policies of 0007), reduced to what 0013, 0068, 0070, 0073, 0118 and 0122 touch.
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, migrate, seed, U } from "@/test/pg-harness";

const FILE = "0122_strategy_changes_permissions.sql";
const SL = "00000000-0000-4000-8000-0000000000a3";
const DESK = "00000000-0000-4000-8000-0000000000a4";
const ICP = "00000000-0000-4000-8000-0000000000c1";
const PRODUCT = "00000000-0000-4000-8000-0000000000c2";
const DENIED = /permission denied/;
const REFUSED = /create_strategy_change:/; // the function's own refusal, not «does not exist»

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string, B: string;
const rows = async (sql: string, params?: unknown[]) =>
  (await db.query(sql, params)).rows as Record<string, any>[];
const asUser = (uid: string | null, sql: string, params?: unknown[]) =>
  as(db, uid, () => rows(sql, params));
const one = async (sql: string, params?: unknown[]) => (await rows(sql, params))[0]!;

type Change = {
  table: "icp_profiles" | "products";
  op: "update";
  id: string;
  values: Record<string, unknown>;
};
const ICP_CHANGE: Change = {
  table: "icp_profiles",
  op: "update",
  id: ICP,
  values: { industries: "Logística", company_size: "51–200" },
};
const PRICE_CHANGE: Change = {
  table: "products",
  op: "update",
  id: PRODUCT,
  values: { price: 100 },
};

let seq = 0;
/** A strategic suggestion as the server leaves it (superuser insert). */
const suggestion = async (
  over: {
    change?: Change | null;
    status?: string;
    org?: string;
    userId?: string | null;
    actionType?: string;
  } = {},
) => {
  const change = over.change === undefined ? ICP_CHANGE : over.change;
  const meta = {
    element: change?.table === "products" ? "product_price" : "icp",
    kind: "change",
    evidence: [{ table: "deals", id: "d1", label: "Deal 1", link: "/deals?deal=d1" }],
    evidence_level: "low",
    sample_size: 1,
    action_type: over.actionType ?? "strategy_change",
    fingerprint: "abc12345",
    ...(change ? { change } : {}),
  };
  return (
    await one(
      `insert into suggestions (org_id, user_id, detector, dedupe_key, title, strategy, status)
       values ($1,$2,'strategy_icp',$3,'t',$4::jsonb,$5) returning id`,
      [
        over.org ?? A,
        over.userId ?? null,
        `k${++seq}`,
        JSON.stringify(meta),
        over.status ?? "approved",
      ],
    )
  ).id as string;
};

type Args = {
  org?: string;
  op?: string;
  table?: string | null;
  target?: string | null;
  values?: Record<string, unknown>;
  by?: string | null;
};
const argsOf = (c: Change | null): Args =>
  c
    ? { op: c.op, table: c.table, target: c.id, values: c.values }
    : { op: "manual", table: null, target: null, values: {} };
const create = async (uid: string | null, sid: string, a: Args = argsOf(ICP_CHANGE)) =>
  (
    await asUser(
      uid,
      `select public.create_strategy_change($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8) as id`,
      [
        a.org ?? A,
        sid,
        a.op,
        a.table,
        a.target,
        JSON.stringify(a.values),
        "{}",
        a.by === undefined ? uid : a.by,
      ],
    )
  )[0]!.id as string;
const stored = (sid: string) =>
  rows("select * from strategy_changes where suggestion_id = $1", [sid]);

beforeAll(async () => {
  db = await build();
  ({ A, B } = await seed(db));
  await db.exec(`
    insert into org_members (org_id, user_id, role) values ('${A}','${SL}','sales_leader'),('${A}','${DESK}','deal_desk');
    insert into profiles (id, current_org_id) values ('${SL}','${A}'),('${DESK}','${A}');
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
  `);
  await migrate(db, [
    "0013_suggestions_team_visibility.sql",
    "0068_strategic_suggestions_and_loss_reason.sql",
    "0070_strategy_execution.sql",
    "0073_strategy_decisions_guard.sql",
    "0118_suggestions_action_column_grants.sql",
    FILE,
  ]);
}, 60_000);

describe("O-012: nobody signed in inserts a change directly", () => {
  it("the migration can run again", async () => {
    await expect(migrate(db, [FILE])).resolves.not.toThrow();
  });
  it.each([
    ["AE", U.aeA],
    ["Sales Leader", SL],
    ["Owner", U.ownerA],
  ])("the %s cannot insert, whatever the status", async (_r, uid) => {
    const sid = await suggestion();
    for (const status of ["pending", "applied"])
      await expect(
        asUser(
          uid,
          `insert into strategy_changes (org_id, suggestion_id, element, op, status) values ($1,$2,'icp','manual',$3)`,
          [A, sid, status],
        ),
      ).rejects.toThrow(DENIED);
  });
});

describe("D26: the function creates only pending changes, for who decides strategy", () => {
  it.each([
    ["Sales Leader", SL],
    ["Owner", U.ownerA],
  ])("the %s creates one, pending, in their name and reads it", async (_r, uid) => {
    const sid = await suggestion();
    const id = await create(uid, sid);
    const [row] = await stored(sid);
    expect(row).toMatchObject({
      id,
      org_id: A,
      element: "icp",
      op: "update",
      target_table: "icp_profiles",
      target_id: ICP,
      values: ICP_CHANGE.values,
      status: "pending",
      created_by: uid,
      previous: null,
      applied_at: null,
      undo_until: null,
      decided_by: null,
      decided_at: null,
    });
    expect(await asUser(uid, "select id from strategy_changes where id = $1", [id])).toHaveLength(
      1,
    );
  });

  it("an AE cannot create one", async () => {
    const sid = await suggestion();
    await expect(create(U.aeA, sid)).rejects.toThrow(REFUSED);
    expect(await stored(sid)).toHaveLength(0);
  });

  it("deal desk creates one only for products", async () => {
    const icp = await suggestion();
    await expect(create(DESK, icp)).rejects.toThrow(REFUSED);
    const manual = await suggestion({ change: null });
    await expect(create(DESK, manual, argsOf(null))).rejects.toThrow(REFUSED);
    const price = await suggestion({ change: PRICE_CHANGE });
    await create(DESK, price, argsOf(PRICE_CHANGE));
    expect(await stored(price)).toHaveLength(1);
  });

  it("deal desk cannot use a suggestion assigned to someone else", async () => {
    const sid = await suggestion({ change: PRICE_CHANGE, userId: U.aeA });
    await expect(create(DESK, sid, argsOf(PRICE_CHANGE))).rejects.toThrow(REFUSED);
  });

  it("a manual proposal has nothing to write", async () => {
    const sid = await suggestion({ change: null });
    await create(SL, sid, argsOf(null));
    expect((await stored(sid))[0]).toMatchObject({
      op: "manual",
      target_table: null,
      target_id: null,
      values: {},
      base: {},
      status: "pending",
    });
  });

  it.each(["pending", "snoozed", "dismissed", "resolved"])(
    "a suggestion in status %s is refused",
    async (status) => {
      const sid = await suggestion({ status });
      await expect(create(SL, sid)).rejects.toThrow(REFUSED);
      expect(await stored(sid)).toHaveLength(0);
    },
  );

  it("a suggestion that is not a strategy change is refused", async () => {
    const sid = await suggestion({ actionType: "experiment" });
    await expect(create(SL, sid)).rejects.toThrow(REFUSED);
  });

  it("another company: its suggestion and its id are refused", async () => {
    const theirs = await suggestion({ org: B });
    await expect(create(SL, theirs)).rejects.toThrow(REFUSED);
    await expect(create(SL, theirs, { ...argsOf(ICP_CHANGE), org: B })).rejects.toThrow(REFUSED);
    const mine = await suggestion();
    await expect(create(U.ownerB, mine)).rejects.toThrow(REFUSED);
    expect(await stored(theirs)).toHaveLength(0);
    expect(await stored(mine)).toHaveLength(0);
  });

  it.each([
    ["other values", { values: { industries: "Otra", company_size: "51–200" } }],
    ["one field less", { values: { industries: "Logística" } }],
    ["another table", { table: "products" }],
    ["another record", { target: PRODUCT }],
    ["another operation", { op: "create", target: null }],
  ])("%s than the suggestion says is refused", async (_n, over) => {
    const sid = await suggestion();
    await expect(create(SL, sid, { ...argsOf(ICP_CHANGE), ...over })).rejects.toThrow(REFUSED);
    expect(await stored(sid)).toHaveLength(0);
  });

  it("cannot be signed with someone else's name", async () => {
    const sid = await suggestion();
    await expect(create(SL, sid, { ...argsOf(ICP_CHANGE), by: U.ownerA })).rejects.toThrow(REFUSED);
  });

  it("there is no way to pass a status: a second proposal never replaces or reopens the first", async () => {
    const sid = await suggestion();
    await create(SL, sid);
    await db.query("update strategy_changes set status = 'applied' where suggestion_id = $1", [
      sid,
    ]);
    await expect(create(SL, sid)).rejects.toThrow(/duplicate|unique/);
    expect((await stored(sid))[0]!.status).toBe("applied");
  });

  it("runs as its owner with a fixed search_path and is closed to anon", async () => {
    const fn = await one(
      "select prosecdef, proconfig from pg_proc where proname = 'create_strategy_change'",
    );
    expect(fn.prosecdef).toBe(true);
    expect(fn.proconfig).toEqual(["search_path=public, pg_temp"]);
    const grants = await one(
      `select has_function_privilege('anon', oid, 'execute') as anon,
              has_function_privilege('authenticated', oid, 'execute') as auth
       from pg_proc where proname = 'create_strategy_change'`,
    );
    expect(grants).toEqual({ anon: false, auth: true });
  });

  describe("the privileged client (Telegram) is checked against the person it acts for", () => {
    it("a leader goes through", async () => {
      const sid = await suggestion();
      await create(null, sid, { ...argsOf(ICP_CHANGE), by: SL });
      expect((await stored(sid))[0]).toMatchObject({ status: "pending", created_by: SL });
    });
    it.each([
      ["an AE", U.aeA],
      ["someone of another company", U.ownerB],
      ["nobody", null],
    ])("%s is refused", async (_n, by) => {
      const sid = await suggestion();
      await expect(create(null, sid, { ...argsOf(ICP_CHANGE), by })).rejects.toThrow(REFUSED);
      expect(await stored(sid)).toHaveLength(0);
    });
  });

  it("a signed-in role without a user is refused even with p_by", async () => {
    const sid = await suggestion();
    await db.exec("set role authenticated");
    try {
      await expect(
        db.query(
          `select public.create_strategy_change($1,$2,'update','icp_profiles',$3,$4::jsonb,'{}'::jsonb,$5)`,
          [A, sid, ICP, JSON.stringify(ICP_CHANGE.values), SL],
        ),
      ).rejects.toThrow(REFUSED);
    } finally {
      await db.exec("reset role");
    }
  });
});

describe("O-013: only who decides strategy reads the changes", () => {
  let icp: string, price: string;
  beforeAll(async () => {
    icp = await create(SL, await suggestion());
    price = await create(SL, await suggestion({ change: PRICE_CHANGE }), argsOf(PRICE_CHANGE));
  });
  const seen = async (uid: string) =>
    (await asUser(uid, "select id from strategy_changes where id in ($1,$2)", [icp, price])).map(
      (r: Record<string, any>) => r.id as string,
    );

  it("an AE reads none", async () => {
    expect(await asUser(U.aeA, "select id from strategy_changes")).toHaveLength(0);
  });
  it("leaders read all", async () => {
    expect((await seen(SL)).sort()).toEqual([icp, price].sort());
    expect((await seen(U.ownerA)).sort()).toEqual([icp, price].sort());
  });
  it("deal desk reads only products", async () => {
    expect(await seen(DESK)).toEqual([price]);
  });
  it("another company reads none", async () => {
    expect(await seen(U.ownerB)).toEqual([]);
  });
  it("leaders still move a change on", async () => {
    const done = await asUser(
      SL,
      "update strategy_changes set status = 'rejected' where id = $1 returning id",
      [icp],
    );
    expect(done).toHaveLength(1);
  });
});

describe("O-012: decide_strategy_suggestion signs with the session", () => {
  const decide = (uid: string | null, id: string, by: string) =>
    asUser(uid, `select public.decide_strategy_suggestion($1,$2,'accept',null,null,$3) as status`, [
      id,
      A,
      by,
    ]);
  const log = (id: string) =>
    rows("select decided_by from strategy_decisions where suggestion_id = $1", [id]);

  it("a signed-in person cannot decide in someone else's name", async () => {
    const sid = await suggestion({ status: "pending" });
    await expect(decide(U.aeA, sid, U.ownerA)).rejects.toThrow(/p_by/);
    expect((await one("select status from suggestions where id = $1", [sid])).status).toBe(
      "pending",
    );
    expect(await log(sid)).toHaveLength(0);
  });
  it("in their own name it works", async () => {
    const sid = await suggestion({ status: "pending" });
    expect((await decide(SL, sid, SL))[0]!.status).toBe("approved");
    expect(await log(sid)).toEqual([{ decided_by: SL }]);
  });
  it("the privileged client keeps naming the person it acts for", async () => {
    const sid = await suggestion({ status: "pending" });
    expect((await decide(null, sid, U.aeA))[0]!.status).toBe("approved");
    expect(await log(sid)).toEqual([{ decided_by: U.aeA }]);
  });
});
