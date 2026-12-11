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

/** What the targets hold: the base a proposal over them remembers. */
const BASES = {
  icp_profiles: { industries: "Salud", company_size: "" },
  products: { price: 49 },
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
  base?: unknown;
};
const argsOf = (c: Change | null): Args =>
  c
    ? { op: c.op, table: c.table, target: c.id, values: c.values, base: BASES[c.table] }
    : { op: "manual", table: null, target: null, values: {}, base: {} };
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
        JSON.stringify(a.base ?? {}),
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
    grant all on public.org_members to service_role; -- as 0002 does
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
    insert into products (id, org_id, name, price) values ('${PRODUCT}','${A}','Producto 1', 49.00);
    insert into icp_profiles (id, org_id, name, industries) values ('${ICP}','${A}','ICP 1','Salud');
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
    expect((await decide(null, sid, SL))[0]!.status).toBe("approved");
    expect(await log(sid)).toEqual([{ decided_by: SL }]);
  });
});

describe("round 2 · the role is checked against the suggestion, not against what the caller says", () => {
  it("deal desk cannot pass a manual proposal «on products» over an ICP suggestion", async () => {
    const sid = await suggestion();
    await expect(create(DESK, sid, { ...argsOf(null), table: "products" })).rejects.toThrow(
      REFUSED,
    );
    expect(await stored(sid)).toHaveLength(0);
  });
  it.each([
    ["a leader", SL, ICP_CHANGE],
    ["deal desk", DESK, PRICE_CHANGE],
  ])("%s cannot turn a suggestion with a change into a manual one", async (_n, uid, change) => {
    const sid = await suggestion({ change });
    await expect(create(uid, sid, argsOf(null))).rejects.toThrow(REFUSED);
    expect(await stored(sid)).toHaveLength(0);
  });
});

describe("round 2 · the base stored is the current value of the target, whatever p_base says", () => {
  it.each([
    ["an invented value", { industries: "Otra", company_size: "" }],
    ["a field missing", { industries: "Salud" }],
    ["a field more", { ...BASES.icp_profiles, name: "x" }],
    ["nothing", {}],
  ])("%s still creates the proposal, with the current value as base", async (_n, base) => {
    // Never refused: the suggestion is already accepted and a retry does not propose again.
    const sid = await suggestion();
    await create(SL, sid, { ...argsOf(ICP_CHANGE), base });
    expect((await stored(sid))[0]).toMatchObject({ status: "pending", base: BASES.icp_profiles });
  });
  it("a number keeps its value", async () => {
    const sid = await suggestion({ change: PRICE_CHANGE });
    await create(SL, sid, argsOf(PRICE_CHANGE));
    expect((await stored(sid))[0]!.base).toEqual({ price: 49 });
  });
  it("a record that is gone, or of another company, reads as empty", async () => {
    const change = { ...PRICE_CHANGE, id: "00000000-0000-4000-8000-0000000000c9" };
    const sid = await suggestion({ change });
    await create(SL, sid, { ...argsOf(change), base: { price: null } });
    expect(await stored(sid)).toHaveLength(1);
  });
});

describe("round 2 · accepting a strategy change takes the same role as creating it", () => {
  const decide = (uid: string | null, id: string, by: string, what = "accept") =>
    asUser(uid, `select public.decide_strategy_suggestion($1,$2,$3,null,null,$4) as status`, [
      id,
      A,
      what,
      by,
    ]);
  const pendingOne = (over: Parameters<typeof suggestion>[0] = {}) =>
    suggestion({ status: "pending", ...over });
  const untouched = async (id: string) => {
    expect((await one("select status from suggestions where id = $1", [id])).status).toBe(
      "pending",
    );
    expect(
      await rows("select 1 from strategy_decisions where suggestion_id = $1", [id]),
    ).toHaveLength(0);
  };

  it.each([
    ["an AE", U.aeA, U.aeA, ICP_CHANGE],
    ["deal desk, on the ICP", DESK, DESK, ICP_CHANGE],
    ["deal desk, with nothing to write", DESK, DESK, null],
    ["the privileged client for an AE", null, U.aeA, ICP_CHANGE],
  ])("%s is refused and it stays pending", async (_n, uid, by, change) => {
    const sid = await pendingOne({ change });
    await expect(decide(uid, sid, by)).rejects.toThrow(/does not decide/);
    await untouched(sid);
  });
  it("deal desk accepts a change of products", async () => {
    const sid = await pendingOne({ change: PRICE_CHANGE });
    expect((await decide(DESK, sid, DESK))[0]!.status).toBe("approved");
  });
  it.each(["postpone", "dismiss"])("an AE can still %s a strategy change", async (what) => {
    const sid = await pendingOne();
    expect((await decide(U.aeA, sid, U.aeA, what))[0]!.status).not.toBeNull();
  });
  it("an AE still accepts an experiment", async () => {
    const sid = await pendingOne({ change: null, actionType: "experiment" });
    expect((await decide(U.aeA, sid, U.aeA))[0]!.status).toBe("approved");
  });
});

describe("round 2 · O-014: an update cannot forge an applied row", () => {
  const GUARD = /strategy_changes:/;
  const CREATE_CHANGE = { table: "products", op: "create", values: { name: "Nuevo" } };
  const row = async (change: Change | null = ICP_CHANGE) => {
    const sid = await suggestion({ change });
    return create(SL, sid, argsOf(change));
  };
  const createRow = async () => {
    const sid = await suggestion({ change: CREATE_CHANGE as unknown as Change });
    return create(SL, sid, {
      op: "create",
      table: "products",
      target: null,
      values: CREATE_CHANGE.values,
      base: { name: null },
    });
  };
  const set = (id: string, what: string, uid = SL) =>
    asUser(uid, `update strategy_changes set ${what} where id = $1 returning status`, [id]);
  // The writes of strategy-execute-core.ts, column by column.
  const APPLY = `status = 'applied', applied_at = now(), undo_until = now() + interval '24 hours', decided_by = '${SL}', decided_at = now(), previous = '{"values":{},"sources":{}}'`;
  const ROLLBACK = `status = 'pending', applied_at = null, undo_until = null, decided_by = null, decided_at = null, previous = null`;
  const CLOSE = (status: string) =>
    `status = '${status}', decided_by = '${SL}', decided_at = now()`;
  const SEAL = `target_id = '${PRODUCT}', applied_at = now(), undo_until = now() + interval '24 hours'`;

  it("the update policy checks the new row like the old one", async () => {
    const p = await one(
      "select qual, with_check from pg_policies where tablename = 'strategy_changes' and cmd = 'UPDATE'",
    );
    expect(p.with_check).toBe(p.qual);
  });

  it("apply, undo; apply, roll back, apply again", async () => {
    const id = await row();
    await set(id, APPLY);
    await set(id, ROLLBACK);
    await set(id, APPLY);
    expect(await set(id, CLOSE("undone"))).toHaveLength(1);
  });
  it.each(["rejected", "done_by_hand"])("pending to %s", async (status) => {
    expect(await set(await row(null), CLOSE(status))).toHaveLength(1);
  });
  it("a create is sealed once with the id and the clock of the record", async () => {
    const id = await createRow();
    await set(id, APPLY);
    expect(await set(id, SEAL)).toHaveLength(1);
    await expect(set(id, `target_id = '${ICP}'`)).rejects.toThrow(GUARD);
    // A later time: the clock may repeat now() within a millisecond, and an unchanged value is not an update.
    await expect(set(id, "applied_at = now() + interval '1 hour'")).rejects.toThrow(GUARD);
    expect(await set(id, CLOSE("undone"))).toHaveLength(1);
  });
  it("a create without a record clock is sealed with the id alone", async () => {
    const id = await createRow();
    await set(id, APPLY);
    expect(await set(id, `target_id = '${PRODUCT}'`)).toHaveLength(1);
  });

  it.each([
    ["id", "gen_random_uuid()"],
    ["org_id", "gen_random_uuid()"],
    ["suggestion_id", "gen_random_uuid()"],
    ["element", "'segment'"],
    ["op", "'create'"],
    ["target_table", "'segments'"],
    ['"values"', `'{"industries":"x"}'`],
    ["base", `'{"industries":"x"}'`],
    ["created_by", `'${U.ownerA}'`],
    ["created_at", "now() - interval '1 year'"],
    ["target_id", `'${PRODUCT}'`],
  ])("%s never changes, not even while applying", async (column, value) => {
    const id = await row();
    await expect(set(id, `${column} = ${value}`)).rejects.toThrow(GUARD);
    await expect(set(id, `${APPLY}, ${column} = ${value}`)).rejects.toThrow(GUARD);
  });

  it.each([
    ["previous", `'{"values":{"industries":"x"},"sources":{}}'`],
    ["applied_at", "now()"],
    ["undo_until", "now() + interval '1 year'"],
    ["decided_by", `'${U.ownerA}'`],
    ["decided_at", "now()"],
  ])("%s is not written without a decision, pending or applied", async (column, value) => {
    const id = await row();
    await expect(set(id, `${column} = ${value}`)).rejects.toThrow(GUARD);
    await set(id, APPLY);
    const later = value === "now()" ? "now() + interval '1 hour'" : value;
    await expect(set(id, `${column} = ${later}`)).rejects.toThrow(GUARD);
  });

  it.each(["rejected", "done_by_hand"])("previous does not travel with %s", async (status) => {
    await expect(set(await row(), `${CLOSE(status)}, previous = '{}'`)).rejects.toThrow(GUARD);
  });
  it("previous does not change while undoing, nor survive a roll back", async () => {
    const id = await row();
    await set(id, APPLY);
    await expect(set(id, `${CLOSE("undone")}, previous = '{}'`)).rejects.toThrow(GUARD);
    await expect(set(id, "status = 'pending'")).rejects.toThrow(GUARD);
  });

  it.each([
    [[], "undone"],
    [[APPLY], "rejected"],
    [[APPLY], "done_by_hand"],
    [[CLOSE("rejected")], "pending"],
    [[CLOSE("rejected")], "applied"],
    [[CLOSE("done_by_hand")], "pending"],
    [[APPLY, CLOSE("undone")], "applied"],
    [[APPLY, CLOSE("undone")], "pending"],
  ])("after %j there is no way to %s", async (steps, status) => {
    const id = await row();
    for (const step of steps) await set(id, step);
    await expect(set(id, `status = '${status}'`)).rejects.toThrow(GUARD);
  });

  it("deal desk moves a change of products on, with the same limits", async () => {
    const id = await row(PRICE_CHANGE);
    await expect(set(id, "base = '{}'", DESK)).rejects.toThrow(GUARD);
    expect(await set(id, CLOSE("rejected"), DESK)).toHaveLength(1);
  });
});
