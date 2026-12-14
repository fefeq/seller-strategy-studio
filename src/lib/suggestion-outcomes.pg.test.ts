// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in the other .pg tests */
// specs/sugerencia-resultado (F-024, D5, D6; plan-tecnico O1–O11, S12), migration 0130: the outcome of a suggestion lives in
// the database per company. Runs on an in-process Postgres (PGlite) with fictional companies and people and never touches a
// real database. suggestions is a replica of 0007 with the real 0013 (visibility) and 0118 (column grants) applied on top.
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, migrate, seed, U } from "@/test/pg-harness";

const FILE = "0130_suggestion_outcomes.sql";
const SL = "00000000-0000-4000-8000-0000000000a3";
const AE2 = "00000000-0000-4000-8000-0000000000a4";
/** Member of A (ae) and of B (ae), working in A. */
const MULTI = "00000000-0000-4000-8000-0000000000a5";
const AE1 = U.aeA;
const DENIED = /permission denied/;
const RLS = /row-level security/;
const CANNOT = /No puedes registrar|no la puedes ver|row-level security/;
const FUNCTIONS = [
  "suggestion_outcomes_guard()",
  "record_suggestion_outcome(uuid,text,boolean)",
  "suggestion_outcome_counts(uuid,timestamptz,timestamptz)",
];

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string, B: string;
const rows = async (sql: string, params?: unknown[]) =>
  (await db.query(sql, params)).rows as Record<string, any>[];
const one = async (sql: string, params?: unknown[]) => (await rows(sql, params))[0]!;
const asUser = (
  uid: string | null,
  sql: string,
  params?: unknown[],
): Promise<Record<string, any>[]> => as(db, uid, () => rows(sql, params));
async function asAnon(sql: string, params?: unknown[]) {
  await db.exec("set role anon");
  try {
    return await rows(sql, params);
  } finally {
    await db.exec("reset role");
  }
}

let seq = 0;
/** A suggestion as the server leaves it (superuser insert). */
const suggestion = async (
  status = "approved",
  userId: string | null = null,
  orgId?: string,
  createdAt = "now()",
) =>
  (
    await one(
      `insert into suggestions (org_id, user_id, detector, dedupe_key, title, status, created_at)
       values ($1,$2,'late_lead',$3,'Título',$4,${createdAt}) returning id`,
      [orgId ?? A, userId, `k${++seq}`, status],
    )
  ).id as string;
const setStatus = (id: string, status: string) =>
  db.query("update suggestions set status = $2 where id = $1", [id, status]);
const record = async (
  uid: string,
  id: string,
  outcome: string | null,
  edited: boolean | null = false,
) =>
  (
    await asUser(uid, "select * from public.record_suggestion_outcome($1, $2, $3)", [
      id,
      outcome,
      edited,
    ])
  )[0]!;
const stored = (id: string) =>
  one("select * from suggestion_outcomes where suggestion_id = $1", [id]);
const counts = (uid: string, org: string) =>
  asUser(
    uid,
    "select outcome, accepted, n from public.suggestion_outcome_counts($1, null, null) order by outcome, accepted",
    [org],
  );

beforeAll(async () => {
  db = await build();
  ({ A, B } = await seed(db));
  // Supabase also gives anon and authenticated EXECUTE on new functions: mimic it so the migration must revoke it.
  await db.exec(
    "alter default privileges in schema public grant all on functions to anon, authenticated, service_role;",
  );
  await db.exec(`
    insert into org_members (org_id, user_id, role) values
      ('${A}','${SL}','sales_leader'), ('${A}','${AE2}','ae'), ('${A}','${MULTI}','ae'), ('${B}','${MULTI}','ae');
    insert into profiles (id, current_org_id) values ('${SL}','${A}'), ('${AE2}','${A}'), ('${MULTI}','${A}');
    create table public.suggestions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id) on delete cascade, user_id uuid,
      detector text not null, dedupe_key text not null, priority int not null default 2 check (priority between 1 and 3), title text not null,
      body text not null default '', link text, action jsonb, strategy jsonb,
      status text not null default 'pending' check (status in ('pending','approved','snoozed','dismissed','resolved')),
      snoozed_until timestamptz, notified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
      unique (org_id, dedupe_key));
    create table public.agent_pending_actions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id) on delete cascade,
      user_id uuid not null, conversation_id uuid, tool text not null, args jsonb not null default '{}', summary text not null default '',
      status text not null default 'pending', result text not null default '', created_at timestamptz not null default now(), decided_at timestamptz);
    grant all on public.suggestions, public.agent_pending_actions to service_role;
    alter table public.suggestions enable row level security;
    create policy "org read" on public.suggestions for select to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid()));
    create policy "org insert" on public.suggestions for insert to authenticated with check (public.is_org_member(org_id));
    create policy "org update" on public.suggestions for update to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid())) with check (public.is_org_member(org_id));
    create table public.play_states (org_id uuid, play_id text, enabled boolean);
    alter table public.play_states enable row level security;
    set time zone 'UTC';
  `);
  await migrate(db, [
    "0013_suggestions_team_visibility.sql",
    "0087_price_suggestions_and_blocked_plays_guard.sql", // RESTRICTIVE: price suggestions only for price roles
    "0118_suggestions_action_column_grants.sql",
    "0126_strategy_proposals_visibility.sql", // RESTRICTIVE: strategy proposals only for who may accept them
    FILE,
  ]);
  await migrate(db, [FILE, "0131_suggestion_outcomes_comment.sql"]); // re-runnable
}, 60_000);

const EX = "00000000-0000-4000-8000-0000000000a6";
const DEAL_DESK = "00000000-0000-4000-8000-0000000000a7";
const CHANGE = JSON.stringify({
  action_type: "strategy_change",
  element: "icp",
  change: { table: "icp_profiles" },
});

describe("review 2 of Oli", () => {
  it("O1: a direct UPDATE that changes nothing keeps author and date", async () => {
    const id = await suggestion();
    await record(AE1, id, "meeting");
    await db.query(
      "update suggestion_outcomes set recorded_at = recorded_at - interval '1 hour' where suggestion_id = $1",
      [id],
    );
    const before = await stored(id);
    await asUser(
      AE2,
      "update suggestion_outcomes set outcome = outcome, draft_edited = draft_edited where suggestion_id = $1",
      [id],
    );
    await asUser(
      AE2,
      "update suggestion_outcomes set outcome = 'meeting' where suggestion_id = $1",
      [id],
    );
    expect(await stored(id)).toMatchObject({ recorded_by: AE1, recorded_at: before.recorded_at });
    // a direct UPDATE that changes the outcome does make them the author
    await asUser(
      AE2,
      "update suggestion_outcomes set outcome = 'replied' where suggestion_id = $1",
      [id],
    );
    expect((await stored(id)).recorded_by).toBe(AE2);
    // the same outcome through record_suggestion_outcome also does (D6/O9)
    expect((await record(AE1, id, "replied")).recorded_by).toBe(AE1);
    // and the flag does not leak to a later statement of the same transaction (review 3, O12): AE2 records another
    // suggestion and then, in the same BEGIN…COMMIT, re-marks this one directly with the same outcome.
    const other = await suggestion();
    await as(db, AE2, () =>
      db.exec(`begin;
        select * from public.record_suggestion_outcome('${other}', 'meeting', false);
        update suggestion_outcomes set outcome = 'replied' where suggestion_id = '${id}';
        commit;`),
    );
    expect((await stored(other)).recorded_by).toBe(AE2);
    expect((await stored(id)).recorded_by).toBe(AE1);
  });

  it("O13: no function executable by authenticated runs dynamic SQL or set_config with a variable name", async () => {
    const fns = await rows(
      `select p.oid::regprocedure::text as name, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')`,
    );
    expect(fns.map((f) => f.name)).toContain("record_suggestion_outcome(uuid,text,boolean)");
    const offending = fns.filter(
      (f) =>
        /\bexecute\b(?!\s+function)/i.test(f.prosrc as string) ||
        /set_config\s*\(\s*[^'\s]/i.test(f.prosrc as string),
    );
    expect(offending.map((f) => f.name)).toEqual([]);
  });

  it("O4: suggestion_id never changes and org_id stays, even for service_role", async () => {
    const id = await suggestion();
    const other = await suggestion();
    await record(AE1, id, "meeting");
    await expect(
      asUser(null, "update suggestion_outcomes set suggestion_id = $2 where suggestion_id = $1", [
        id,
        other,
      ]),
    ).rejects.toThrow(/42501|no cambia de sugerencia/);
    await asUser(null, "update suggestion_outcomes set org_id = $2 where suggestion_id = $1", [
      id,
      B,
    ]);
    expect((await stored(id)).org_id).toBe(A);
  });

  it("O2: an AE neither writes nor reads outcomes of price suggestions or strategy proposals", async () => {
    await db.exec(`insert into org_members (org_id, user_id, role) values ('${A}','${DEAL_DESK}','deal_desk') on conflict do nothing;
      insert into profiles (id, current_org_id) values ('${DEAL_DESK}','${A}') on conflict do nothing;`);
    const price = (
      await one(
        `insert into suggestions (org_id, detector, dedupe_key, title, status)
         values ($1,'strategy_product_price','strategy_product_price:price:' || gen_random_uuid(),'t','approved') returning id`,
        [A],
      )
    ).id as string;
    const proposal = (
      await one(
        `insert into suggestions (org_id, detector, dedupe_key, title, status, strategy)
         values ($1,'strategy_icp','p' || gen_random_uuid(),'t','approved',$2::jsonb) returning id`,
        [A, CHANGE],
      )
    ).id as string;
    for (const id of [price, proposal]) {
      await expect(record(AE1, id, "replied")).rejects.toThrow(CANNOT);
      await record(U.ownerA, id, "meeting");
      expect(
        await asUser(AE1, "select 1 from suggestion_outcomes where suggestion_id = $1", [id]),
      ).toEqual([]);
      expect(
        await asUser(
          AE1,
          "update suggestion_outcomes set outcome = 'replied' where suggestion_id = $1 returning *",
          [id],
        ),
      ).toEqual([]);
      await expect(record(AE1, id, null, null)).rejects.toThrow(CANNOT);
    }
    // Deal Desk sees price suggestions, not an ICP strategy proposal
    expect((await record(DEAL_DESK, price, "objection")).outcome).toBe("objection");
    await expect(record(DEAL_DESK, proposal, "objection")).rejects.toThrow(CANNOT);
  });

  it("O2: a former member whose current_org still points at A neither reads nor writes", async () => {
    await db.exec(`insert into org_members (org_id, user_id, role) values ('${A}','${EX}','ae');
      insert into profiles (id, current_org_id) values ('${EX}','${A}');`);
    const id = await suggestion();
    await record(EX, id, "replied");
    await db.query("delete from org_members where user_id = $1", [EX]);
    expect(await asUser(EX, "select * from suggestion_outcomes")).toEqual([]);
    expect(
      await asUser(
        EX,
        "update suggestion_outcomes set outcome = 'meeting' where suggestion_id = $1 returning *",
        [id],
      ),
    ).toEqual([]);
    await expect(record(EX, id, "meeting")).rejects.toThrow(CANNOT);
    await expect(record(EX, await suggestion(), "meeting")).rejects.toThrow(CANNOT);
    await expect(counts(EX, A)).rejects.toThrow(/No perteneces/);
  });

  it("O2: undo without a previous row is refused with 42501", async () => {
    const id = await suggestion();
    await expect(record(AE1, id, null, null)).rejects.toThrow(/No puedes registrar/);
    expect(await rows("select 1 from suggestion_outcomes where suggestion_id = $1", [id])).toEqual(
      [],
    );
  });

  it("O3: the period of the count is rounded to whole days", async () => {
    const org = await one("insert into organizations (name) values ('Empresa E') returning id");
    const E = org.id as string;
    const OWNER_E = "00000000-0000-4000-8000-0000000000e1";
    await db.exec(`insert into org_members (org_id, user_id, role) values ('${E}','${OWNER_E}','owner');
      insert into profiles (id, current_org_id) values ('${OWNER_E}','${E}');`);
    const id = await suggestion("approved", null, E, "'2026-01-01 00:00+00'");
    await record(OWNER_E, id, "meeting");
    await asUser(
      null,
      "update suggestion_outcomes set recorded_at = '2026-01-10 08:00+00' where suggestion_id = $1",
      [id],
    );
    const between = (from: string, to: string) =>
      asUser(OWNER_E, "select outcome, n from public.suggestion_outcome_counts($1, $2, $3)", [
        E,
        from,
        to,
      ]);
    expect(await between("2026-01-10 15:00+00", "2026-01-11 09:00+00")).toEqual([
      { outcome: "meeting", n: 1 },
    ]);
    expect(await between("2026-01-11 00:00+00", "2026-01-12 00:00+00")).toEqual([]);
    expect(await between("2026-01-09 00:00+00", "2026-01-10 23:00+00")).toEqual([]);
  });
});

describe("0130 applies twice and leaves the expected privileges (S12 photo)", () => {
  it("records its application and keeps one trigger, three policies and one unique key", async () => {
    expect(
      (await one("select obj_description('public.suggestion_outcomes'::regclass) as c")).c,
    ).toBe("Records application of 0130_suggestion_outcomes.");
    expect(
      (
        await rows(
          "select policyname from pg_policies where tablename = 'suggestion_outcomes' order by 1",
        )
      ).map((r) => r.policyname),
    ).toEqual(["outcomes insert", "outcomes read", "outcomes update"]);
    expect(
      (
        await one(
          "select count(*)::int as n from pg_trigger where tgrelid = 'public.suggestion_outcomes'::regclass and not tgisinternal",
        )
      ).n,
    ).toBe(1);
    expect(
      (
        await one(
          "select relrowsecurity from pg_class where oid = 'public.suggestion_outcomes'::regclass",
        )
      ).relrowsecurity,
    ).toBe(true);
  });

  it("grants: anon nothing; authenticated select, column insert/update, no delete; service_role the four", async () => {
    const table = await rows(
      `select grantee, privilege_type from information_schema.table_privileges
       where table_schema = 'public' and table_name = 'suggestion_outcomes' and grantee in ('anon','authenticated','service_role','PUBLIC')
       order by 1,2`,
    );
    expect(table).toEqual([
      { grantee: "authenticated", privilege_type: "SELECT" },
      { grantee: "service_role", privilege_type: "DELETE" },
      { grantee: "service_role", privilege_type: "INSERT" },
      { grantee: "service_role", privilege_type: "SELECT" },
      { grantee: "service_role", privilege_type: "UPDATE" },
    ]);
    const columns = await rows(
      `select privilege_type, column_name from information_schema.column_privileges
       where table_schema = 'public' and table_name = 'suggestion_outcomes' and grantee = 'authenticated'
         and privilege_type in ('INSERT','UPDATE') order by 1,2`,
    );
    expect(columns).toEqual([
      { privilege_type: "INSERT", column_name: "draft_edited" },
      { privilege_type: "INSERT", column_name: "outcome" },
      { privilege_type: "INSERT", column_name: "recorded_at" },
      { privilege_type: "INSERT", column_name: "suggestion_id" },
      { privilege_type: "UPDATE", column_name: "draft_edited" },
      { privilege_type: "UPDATE", column_name: "outcome" },
    ]);
  });

  it("EXECUTE: nobody runs the trigger function; authenticated and service_role the other two; anon none", async () => {
    const can = async (role: string, fn: string) =>
      (await one(`select has_function_privilege('${role}', 'public.${fn}', 'execute') as ok`)).ok;
    expect(await can("anon", FUNCTIONS[0]!)).toBe(false);
    expect(await can("authenticated", FUNCTIONS[0]!)).toBe(false);
    for (const fn of FUNCTIONS.slice(1)) {
      expect(await can("anon", fn)).toBe(false);
      expect(await can("authenticated", fn)).toBe(true);
      expect(await can("service_role", fn)).toBe(true);
    }
    const definer = await rows(
      `select proname, prosecdef, proconfig from pg_proc
       where proname in ('suggestion_outcomes_guard','record_suggestion_outcome','suggestion_outcome_counts') order by 1`,
    );
    expect(definer.map((r) => [r.proname, r.prosecdef, r.proconfig])).toEqual([
      ["record_suggestion_outcome", false, ['search_path=""']],
      ["suggestion_outcome_counts", true, ['search_path=""']],
      ["suggestion_outcomes_guard", false, ['search_path=""']],
    ]);
  });

  it("anon can neither read, write nor call anything", async () => {
    const id = await suggestion();
    await expect(asAnon("select * from suggestion_outcomes")).rejects.toThrow(DENIED);
    await expect(
      asAnon(`insert into suggestion_outcomes (suggestion_id, outcome) values ('${id}','replied')`),
    ).rejects.toThrow(DENIED);
    await expect(
      asAnon("select * from public.record_suggestion_outcome($1,'replied',false)", [id]),
    ).rejects.toThrow(DENIED);
    await expect(
      asAnon("select * from public.suggestion_outcome_counts($1,null,null)", [A]),
    ).rejects.toThrow(DENIED);
  });
});

describe("O1: a member of two companies only writes in the suggestion's company", () => {
  it("the trigger takes org_id from the suggestion, whatever is passed", async () => {
    const id = await suggestion();
    // A person cannot even name org_id (no column grant)…
    await expect(
      asUser(
        MULTI,
        `insert into suggestion_outcomes (org_id, suggestion_id, outcome) values ('${B}','${id}','replied')`,
      ),
    ).rejects.toThrow(DENIED);
    // …and a privileged path that passes the wrong one still gets the suggestion's company.
    await asUser(
      null,
      `insert into suggestion_outcomes (org_id, suggestion_id, outcome, recorded_by) values ('${B}','${id}','replied','${U.ownerA}')`,
    );
    expect((await stored(id)).org_id).toBe(A);
    const mine = await record(MULTI, await suggestion(), "meeting");
    expect(mine.org_id).toBe(A);
  });

  it("a suggestion of the other company is refused with 42501", async () => {
    const inB = await suggestion("approved", null, B);
    await expect(record(MULTI, inB, "replied")).rejects.toThrow(CANNOT);
    await expect(
      asUser(
        MULTI,
        `insert into suggestion_outcomes (suggestion_id, outcome) values ('${inB}','replied')`,
      ),
    ).rejects.toThrow(/no la puedes ver/);
    expect(await rows("select 1 from suggestion_outcomes where suggestion_id = $1", [inB])).toEqual(
      [],
    );
  });

  it("the count of A never adds B's outcomes", async () => {
    const before = await counts(MULTI, A);
    await record(U.ownerB, await suggestion("approved", null, B), "no_reply");
    expect(await counts(MULTI, A)).toEqual(before);
    expect(before.some((r) => r.outcome === "no_reply")).toBe(false);
  });
});

describe("O2/D5: only an accepted suggestion takes an outcome; un-accepting keeps the row", () => {
  it.each(["pending", "snoozed", "dismissed"])("a %s suggestion is refused", async (status) => {
    const id = await suggestion(status);
    await expect(record(AE1, id, "replied")).rejects.toThrow(RLS);
    await expect(
      asUser(
        AE1,
        `insert into suggestion_outcomes (suggestion_id, outcome) values ('${id}','replied')`,
      ),
    ).rejects.toThrow(RLS);
  });

  it.each(["approved", "resolved"])("an %s suggestion is accepted", async (status) => {
    const id = await suggestion(status);
    expect((await record(AE1, id, "objection", true)).outcome).toBe("objection");
    expect((await stored(id)).draft_edited).toBe(true);
  });

  it("un-accepting keeps the row, counts it as not accepted, lets undo but not a new mark", async () => {
    const org = await one("insert into organizations (name) values ('Empresa C') returning id");
    const C = org.id as string;
    const OWNER_C = "00000000-0000-4000-8000-0000000000c1";
    await db.exec(`insert into org_members (org_id, user_id, role) values ('${C}','${OWNER_C}','owner');
      insert into profiles (id, current_org_id) values ('${OWNER_C}','${C}');`);
    const id = await suggestion("approved", null, C);
    await record(OWNER_C, id, "meeting");
    expect(await counts(OWNER_C, C)).toEqual([{ outcome: "meeting", accepted: true, n: 1 }]);
    await setStatus(id, "pending");
    expect(await counts(OWNER_C, C)).toEqual([{ outcome: "meeting", accepted: false, n: 1 }]);
    await expect(record(OWNER_C, id, "replied")).rejects.toThrow(RLS);
    await expect(
      asUser(
        OWNER_C,
        "update suggestion_outcomes set outcome = 'replied' where suggestion_id = $1",
        [id],
      ),
    ).rejects.toThrow(RLS);
    expect((await record(OWNER_C, id, null, null)).outcome).toBeNull();
    expect(await stored(id)).toMatchObject({ outcome: null, recorded_by: OWNER_C });
    expect(await counts(OWNER_C, C)).toEqual([]); // undone outcomes are not counted
  });
});

describe("O3/O9/D6: one row per suggestion, the last one who marks wins", () => {
  it("two people on an unassigned suggestion leave one row, the second one's", async () => {
    const id = await suggestion();
    await record(AE1, id, "replied");
    const r = await record(AE2, id, "meeting");
    expect(r).toMatchObject({ outcome: "meeting", recorded_by: AE2, updated_by: AE2 });
    expect(
      (
        await one("select count(*)::int as n from suggestion_outcomes where suggestion_id = $1", [
          id,
        ])
      ).n,
    ).toBe(1);
  });

  it("the same outcome marked by another person makes them the author (O9)", async () => {
    const id = await suggestion();
    const first = await record(AE1, id, "meeting");
    await db.query(
      "update suggestion_outcomes set recorded_at = recorded_at - interval '1 hour' where id = $1",
      [first.id],
    );
    const again = await record(AE2, id, "meeting");
    expect(again.recorded_by).toBe(AE2);
    expect(new Date(again.recorded_at).getTime()).toBeGreaterThan(
      new Date(first.recorded_at).getTime(),
    );
  });

  it("an assigned suggestion: its owner, the Owner and the Sales Leader correct it; another AE does not", async () => {
    const id = await suggestion("approved", AE2);
    await record(AE2, id, "replied");
    await expect(record(AE1, id, "no_reply")).rejects.toThrow(CANNOT);
    expect(
      await asUser(
        AE1,
        "update suggestion_outcomes set outcome = 'no_reply' where suggestion_id = $1 returning *",
        [id],
      ),
    ).toEqual([]);
    expect(await record(U.ownerA, id, "objection")).toMatchObject({
      outcome: "objection",
      recorded_by: U.ownerA,
    });
    expect(await record(SL, id, "meeting")).toMatchObject({ outcome: "meeting", recorded_by: SL });
    expect((await stored(id)).outcome).toBe("meeting");
  });

  it.each([
    ["suggestion_id", "gen_random_uuid()"],
    ["org_id", "gen_random_uuid()"],
    ["recorded_by", `'${U.aeA}'`],
    ["recorded_at", "now()"],
  ])("a person cannot update %s", async (column, value) => {
    const id = await suggestion();
    await record(AE1, id, "replied");
    await expect(
      asUser(AE1, `update suggestion_outcomes set ${column} = ${value} where suggestion_id = $1`, [
        id,
      ]),
    ).rejects.toThrow(DENIED);
  });

  it("nobody deletes from the browser, not even the Owner", async () => {
    const id = await suggestion();
    await record(AE1, id, "replied");
    for (const uid of [AE1, U.ownerA])
      await expect(
        asUser(uid, "delete from suggestion_outcomes where suggestion_id = $1", [id]),
      ).rejects.toThrow(DENIED);
  });
});

describe("O5/D6: who reads what", () => {
  it("an AE reads their own and those of suggestions they see, not another AE's assigned one", async () => {
    const unassigned = await suggestion();
    const others = await suggestion("approved", AE2);
    const mineThenReassigned = await suggestion();
    await record(AE2, unassigned, "replied");
    await record(AE2, others, "meeting");
    await record(AE1, mineThenReassigned, "objection");
    await db.query("update suggestions set user_id = $2 where id = $1", [mineThenReassigned, AE2]);
    const seen = (await asUser(AE1, "select suggestion_id from suggestion_outcomes")).map(
      (r) => r.suggestion_id,
    );
    expect(seen).toContain(unassigned);
    expect(seen).toContain(mineThenReassigned);
    expect(seen).not.toContain(others);
    // …but recorded it, so cannot change it once it belongs to someone else.
    expect(
      await asUser(
        AE1,
        "update suggestion_outcomes set outcome = 'replied' where suggestion_id = $1 returning *",
        [mineThenReassigned],
      ),
    ).toEqual([]);
  });

  it("the Owner and the Sales Leader read every outcome of A; nobody reads B's from A", async () => {
    const all = (await rows("select id from suggestion_outcomes where org_id = $1", [A]))
      .map((r) => r.id)
      .sort();
    for (const uid of [U.ownerA, SL])
      expect(
        (await asUser(uid, "select id from suggestion_outcomes")).map((r) => r.id).sort(),
      ).toEqual(all);
    const inB = (await rows("select id from suggestion_outcomes where org_id = $1", [B])).map(
      (r) => r.id,
    );
    expect(inB.length).toBeGreaterThan(0);
    for (const uid of [U.ownerA, SL, MULTI])
      expect(
        (await asUser(uid, "select id from suggestion_outcomes")).map((r) => r.id),
      ).not.toEqual(expect.arrayContaining([inB[0]]));
  });
});

describe("O6: the database owns who and when", () => {
  it("recorded_by cannot be written by a person and is always auth.uid()", async () => {
    const id = await suggestion();
    await expect(
      asUser(
        AE1,
        `insert into suggestion_outcomes (suggestion_id, outcome, recorded_by) values ('${id}','replied','${AE2}')`,
      ),
    ).rejects.toThrow(DENIED);
    await asUser(
      AE1,
      `insert into suggestion_outcomes (suggestion_id, outcome) values ('${id}','replied')`,
    );
    expect((await stored(id)).recorded_by).toBe(AE1);
  });

  it("recorded_at stays between the suggestion's creation and now", async () => {
    const future = await suggestion();
    await asUser(
      AE1,
      `insert into suggestion_outcomes (suggestion_id, outcome, recorded_at) values ('${future}','replied', now() + interval '30 days')`,
    );
    expect(new Date((await stored(future)).recorded_at).getTime()).toBeLessThanOrEqual(
      Date.now() + 1000,
    );

    const old = await suggestion("approved", null, undefined, "now() - interval '10 days'");
    await asUser(
      AE1,
      `insert into suggestion_outcomes (suggestion_id, outcome, recorded_at) values ('${old}','replied', now() - interval '400 days')`,
    );
    const created = (await one("select created_at from suggestions where id = $1", [old]))
      .created_at;
    expect(new Date((await stored(old)).recorded_at).getTime()).toBe(new Date(created).getTime());

    const within = await suggestion("approved", null, undefined, "now() - interval '10 days'");
    await asUser(
      AE1,
      `insert into suggestion_outcomes (suggestion_id, outcome, recorded_at) values ('${within}','replied', now() - interval '3 days')`,
    );
    const at = new Date((await stored(within)).recorded_at).getTime();
    expect(Math.abs(at - (Date.now() - 3 * 86_400_000))).toBeLessThan(60_000);
  });

  it("without a session (service_role) what is given stays, also on update", async () => {
    const id = await suggestion();
    await record(AE1, id, "replied");
    const before = await stored(id);
    await asUser(
      null,
      "update suggestion_outcomes set outcome = 'meeting' where suggestion_id = $1",
      [id],
    );
    expect(await stored(id)).toMatchObject({
      outcome: "meeting",
      recorded_by: AE1,
      recorded_at: before.recorded_at,
    });
  });
});

describe("D12: draft_edited never goes from true back to false", () => {
  it("record_suggestion_outcome with p_edited false or NULL keeps true; false becomes true", async () => {
    const id = await suggestion();
    expect((await record(AE1, id, "replied", false)).draft_edited).toBe(false);
    expect((await record(AE2, id, "meeting", true)).draft_edited).toBe(true);
    expect((await record(AE1, id, "objection", false)).draft_edited).toBe(true);
    expect((await record(AE1, id, "objection", null)).draft_edited).toBe(true);
    expect((await record(AE1, id, null, false)).draft_edited).toBe(true);
  });

  it("a direct UPDATE to false keeps true, also for service_role", async () => {
    const id = await suggestion();
    await record(AE1, id, "replied", true);
    await asUser(
      AE2,
      "update suggestion_outcomes set draft_edited = false where suggestion_id = $1",
      [id],
    );
    expect((await stored(id)).draft_edited).toBe(true);
    await asUser(
      null,
      "update suggestion_outcomes set draft_edited = false where suggestion_id = $1",
      [id],
    );
    expect((await stored(id)).draft_edited).toBe(true);
  });
});

describe("O11: the local migration's INSERT … ON CONFLICT (suggestion_id) DO NOTHING works as authenticated", () => {
  it("inserts once and the second time changes nothing, without error", async () => {
    const id = await suggestion();
    const sql = `insert into suggestion_outcomes (suggestion_id, outcome, draft_edited, recorded_at)
                 values ($1, $2, true, now() - interval '1 minute') on conflict (suggestion_id) do nothing returning id`;
    expect(await asUser(AE1, sql, [id, "replied"])).toHaveLength(1);
    expect(await asUser(AE2, sql, [id, "meeting"])).toEqual([]);
    expect(await stored(id)).toMatchObject({
      outcome: "replied",
      recorded_by: AE1,
      draft_edited: true,
    });
  });
});

describe("suggestion_outcome_counts: aggregates only, members only", () => {
  it("counts by outcome and acceptance within the period", async () => {
    const org = await one("insert into organizations (name) values ('Empresa D') returning id");
    const D = org.id as string;
    const OWNER_D = "00000000-0000-4000-8000-0000000000d1";
    await db.exec(`insert into org_members (org_id, user_id, role) values ('${D}','${OWNER_D}','owner');
      insert into profiles (id, current_org_id) values ('${OWNER_D}','${D}');`);
    for (const o of ["replied", "replied", "meeting"])
      await record(OWNER_D, await suggestion("approved", null, D), o);
    const resolved = await suggestion("resolved", null, D);
    await record(OWNER_D, resolved, "meeting");
    const dropped = await suggestion("approved", null, D);
    await record(OWNER_D, dropped, "no_reply");
    await setStatus(dropped, "dismissed");
    const undone = await suggestion("approved", null, D);
    await record(OWNER_D, undone, "objection");
    await record(OWNER_D, undone, null, null);
    expect(await counts(OWNER_D, D)).toEqual([
      { outcome: "meeting", accepted: true, n: 2 },
      { outcome: "no_reply", accepted: false, n: 1 },
      { outcome: "replied", accepted: true, n: 2 },
    ]);
    const window = await asUser(
      OWNER_D,
      "select sum(n)::int as n from public.suggestion_outcome_counts($1, now() + interval '1 day', null)",
      [D],
    );
    expect(window[0]!.n).toBeNull();
  });
});

describe("CA4: a member of another company neither reads nor writes anything", () => {
  it("B cannot insert, update, read or count A", async () => {
    const id = await suggestion();
    await expect(record(U.ownerB, id, "replied")).rejects.toThrow(CANNOT);
    await record(AE1, id, "replied");
    expect(
      await asUser(
        U.ownerB,
        "update suggestion_outcomes set outcome = 'meeting' where suggestion_id = $1 returning *",
        [id],
      ),
    ).toEqual([]);
    expect(
      await asUser(U.ownerB, "select * from suggestion_outcomes where org_id = $1", [A]),
    ).toEqual([]);
    await expect(counts(U.ownerB, A)).rejects.toThrow(/No perteneces/);
    expect((await stored(id)).outcome).toBe("replied");
  });
});
