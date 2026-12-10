// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in strategy-f0.pg.test.ts */
// O-001 / ADR-001, migration 0118: what a suggestion executes is written only by the server. Runs on an in-process Postgres
// (PGlite) with two fictional companies and never touches a real database. suggestions, agent_pending_actions, deals and
// play_states are replicas (columns and policies of 0007), reduced to what 0013, 0068, 0073, 0087 and 0118 touch.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { questionSuggestions } from "@/lib/setup-questions";
import { as, build, migrate, REPO, seed, U } from "@/test/pg-harness";

const FILE = "0118_suggestions_action_column_grants.sql";
const SL = "00000000-0000-4000-8000-0000000000a3";
const TABLES = "('suggestions','agent_pending_actions')";
const ACTION = JSON.stringify({ tool: "create_task", args: { title: "x" } });
const DENIED = /permission denied/;

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string, B: string;
const rows = async (sql: string, params?: unknown[]) =>
  (await db.query(sql, params)).rows as Record<string, any>[];
const asUser = (uid: string | null, sql: string, params?: unknown[]) =>
  as(db, uid, () => rows(sql, params));
const one = async (sql: string, params?: unknown[]) => (await rows(sql, params))[0]!;

let seq = 0;
/** A suggestion as the server leaves it (superuser insert), with an action. */
const planted = async (userId: string | null = null, detector = "late_lead") =>
  (
    await one(
      `insert into suggestions (org_id, user_id, detector, dedupe_key, title, body, priority, action)
       values ($1,$2,$3,$4,'Título','Texto',2,$5::jsonb) returning id`,
      [A, userId, detector, `k${++seq}`, ACTION],
    )
  ).id as string;
const get = (id: string) => one("select * from suggestions where id = $1", [id]);

const pending = async (userId: string, orgId = A) =>
  (
    await one(
      `insert into agent_pending_actions (org_id, user_id, tool, args, summary)
       values ($1,$2,'create_task','{"title":"x"}','Crear tarea') returning id`,
      [orgId, userId],
    )
  ).id as string;

const privileges = () =>
  rows(
    `select table_name, grantee, column_name, privilege_type from information_schema.column_privileges
     where table_schema = 'public' and table_name in ${TABLES} and grantee in ('anon','authenticated','service_role')
     order by 1,2,3,4`,
  );

beforeAll(async () => {
  db = await build();
  ({ A, B } = await seed(db));
  await db.exec(`
    insert into org_members (org_id, user_id, role) values ('${A}','${SL}','sales_leader');
    insert into profiles (id, current_org_id) values ('${SL}','${A}');
    create table public.suggestions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id) on delete cascade, user_id uuid,
      detector text not null, dedupe_key text not null, priority int not null default 2 check (priority between 1 and 3), title text not null,
      body text not null default '', link text, action jsonb,
      status text not null default 'pending' check (status in ('pending','approved','snoozed','dismissed','resolved')),
      snoozed_until timestamptz, notified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
      unique (org_id, dedupe_key));
    create table public.agent_pending_actions (
      id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizations(id) on delete cascade,
      user_id uuid not null, conversation_id uuid, tool text not null, args jsonb not null default '{}', summary text not null default '',
      status text not null default 'pending' check (status in ('pending','confirmed','cancelled','failed')),
      result text not null default '', created_at timestamptz not null default now(), decided_at timestamptz);
    grant select, insert, update on public.suggestions, public.agent_pending_actions to authenticated;
    grant all on public.suggestions, public.agent_pending_actions to service_role;
    alter table public.suggestions enable row level security;
    create policy "org read" on public.suggestions for select to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid()));
    create policy "org insert" on public.suggestions for insert to authenticated with check (public.is_org_member(org_id));
    create policy "org update" on public.suggestions for update to authenticated using (org_id = public.current_org() and public.is_org_member(org_id) and (user_id is null or user_id = auth.uid())) with check (public.is_org_member(org_id));
    alter table public.agent_pending_actions enable row level security;
    create policy "own read" on public.agent_pending_actions for select to authenticated using (user_id = auth.uid() and public.is_org_member(org_id));
    create policy "own insert" on public.agent_pending_actions for insert to authenticated with check (user_id = auth.uid() and public.is_org_member(org_id));
    create policy "own update" on public.agent_pending_actions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
    create table public.deals (id uuid primary key default gen_random_uuid(), org_id uuid default public.current_org(), name text);
    create table public.play_states (org_id uuid, play_id text, enabled boolean);
  `);
  await migrate(db, [
    "0013_suggestions_team_visibility.sql",
    "0068_strategic_suggestions_and_loss_reason.sql",
    "0073_strategy_decisions_guard.sql",
    "0087_price_suggestions_and_blocked_plays_guard.sql",
    FILE,
  ]);
}, 60_000);

describe("CA1: a member cannot create or change what a suggestion executes", () => {
  it.each([
    ["action", `'${ACTION}'::jsonb`],
    ["strategy", "'{}'::jsonb"],
    ["status", "'approved'"],
  ])("an AE cannot insert a suggestion with %s", async (column, value) => {
    await expect(
      asUser(
        U.aeA,
        `insert into suggestions (org_id, detector, dedupe_key, title, ${column}) values ('${A}','late_lead','plant-${column}','t',${value})`,
      ),
    ).rejects.toThrow(DENIED);
  });

  it.each([
    ["action", `'${ACTION}'::jsonb`],
    ["strategy", "'{}'::jsonb"],
  ])("neither an AE nor the Owner can change %s from the browser", async (column, value) => {
    const id = await planted();
    for (const uid of [U.aeA, U.ownerA])
      await expect(
        asUser(uid, `update suggestions set ${column} = ${value} where id = $1`, [id]),
      ).rejects.toThrow(DENIED);
  });

  it("an upsert that merges over an existing row cannot swap its action", async () => {
    const id = await planted();
    const { dedupe_key } = await get(id);
    await expect(
      asUser(
        U.aeA,
        `insert into suggestions (org_id, detector, dedupe_key, title) values ('${A}','late_lead',$1,'t')
         on conflict (org_id, dedupe_key) do update set action = '{"tool":"y"}'::jsonb`,
        [dedupe_key],
      ),
    ).rejects.toThrow(DENIED);
  });
});

describe("CA2: a member cannot disguise or redirect a suggestion", () => {
  it.each([
    ["title", "'Inocente'"],
    ["body", "'Inocente'"],
    ["priority", "1"],
    ["detector", "'weekly_report'"],
    ["dedupe_key", "'otra'"],
    ["link", "'/x'"],
  ])("an AE cannot change %s", async (column, value) => {
    const id = await planted();
    await expect(
      asUser(U.aeA, `update suggestions set ${column} = ${value} where id = $1`, [id]),
    ).rejects.toThrow(DENIED);
  });

  it("an AE cannot hand an unassigned suggestion to the Owner", async () => {
    const id = await planted();
    await expect(
      asUser(U.aeA, `update suggestions set user_id = $2 where id = $1`, [id, U.ownerA]),
    ).rejects.toThrow(/row-level security/);
  });

  it.each([
    ["Owner", U.ownerA],
    ["Sales Leader", SL],
  ])("the %s still reassigns", async (_role, uid) => {
    const id = await planted(U.aeA);
    await asUser(uid, `update suggestions set user_id = $2 where id = $1`, [id, SL]);
    expect((await get(id)).user_id).toBe(SL);
  });

  it("an AE still snoozes, dismisses and approves an operational suggestion", async () => {
    for (const status of ["snoozed", "dismissed", "approved"]) {
      const id = await planted(U.aeA);
      await asUser(
        U.aeA,
        `update suggestions set status = $2, snoozed_until = now() + interval '3 days', updated_at = now() where id = $1`,
        [id, status],
      );
      expect((await get(id)).status).toBe(status);
    }
  });

  it("decide_strategy_suggestion still works with the user's client", async () => {
    const meta = {
      element: "icp",
      kind: "create",
      evidence: [{ table: "deals", id: "d1", label: "Deal 1", link: "/deals?deal=d1" }],
      evidence_level: "low",
      sample_size: 1,
      action_type: "strategy_change",
      fingerprint: "abc12345",
    };
    const { id } = await one(
      `insert into suggestions (org_id, detector, dedupe_key, title, strategy) values ($1,'strategy_icp','s1','t',$2::jsonb) returning id`,
      [A, JSON.stringify(meta)],
    );
    const [r] = await asUser(
      U.aeA,
      `select public.decide_strategy_suggestion($1, $2, 'accept', null, null, $3) as status`,
      [id, A, U.aeA],
    );
    expect(r!.status).toBe("approved");
  });
});

describe("CA3: the legitimate writers keep working", () => {
  it("service_role inserts with an action and refreshes the text", async () => {
    const [row] = await asUser(
      null,
      `insert into suggestions (org_id, detector, dedupe_key, title, action) values ($1,'late_lead','srv','t',$2::jsonb) returning id`,
      [A, ACTION],
    );
    await asUser(
      null,
      `update suggestions set title = 'Nuevo', body = 'b', priority = 1, action = null where id = $1`,
      [row!.id],
    );
    expect(await get(row!.id)).toMatchObject({ title: "Nuevo", priority: 1, action: null });
  });

  /** The browser sends exactly the keys of the payload, so the grant is checked against those keys. */
  const insertAsAe = (payload: Record<string, unknown>) => {
    const columns = Object.keys(payload);
    return asUser(
      U.aeA,
      `insert into suggestions (${columns.join(",")}) values (${columns.map((_, i) => `$${i + 1}`).join(",")})
       on conflict (org_id, dedupe_key) do nothing`,
      Object.values(payload),
    );
  };

  it("the payload of the setup questions enters as an AE", async () => {
    const [q] = questionSuggestions(["¿Quién decide la compra?"]);
    await insertAsAe({ ...q, org_id: A });
    await insertAsAe({ ...q, org_id: A }); // asked twice: ignored, not an update
    expect(await rows("select 1 from suggestions where detector = 'setup_question'")).toHaveLength(
      1,
    );
  });

  it("the autopilot account review (no action) enters as an AE", async () => {
    await insertAsAe({
      org_id: A,
      user_id: U.aeA,
      detector: "account_cooling",
      dedupe_key: "account_cooling:1",
      priority: 2,
      title: "Repaso",
      body: "b",
      link: "/accounts/1",
    });
  });
});

describe("D5: a member cannot plant a suggestion on someone else, as urgent or posing as another detector", () => {
  /** Only the columns the member holds a grant on, so what refuses is the insert policy. */
  const plant = (over: Record<string, unknown> = {}, uid = U.aeA) => {
    const row = {
      org_id: A,
      user_id: null,
      detector: "setup_question",
      dedupe_key: `plant${++seq}`,
      priority: 2,
      title: "Texto libre",
      ...over,
    };
    const columns = Object.keys(row);
    return asUser(
      uid,
      `insert into suggestions (${columns.join(",")}) values (${columns.map((_, i) => `$${i + 1}`).join(",")})`,
      Object.values(row),
    );
  };
  const REFUSED = /row-level security/;

  it("an AE cannot insert one for the Owner", async () => {
    await expect(plant({ user_id: U.ownerA })).rejects.toThrow(REFUSED);
  });

  it("an AE cannot insert one with priority 1", async () => {
    await expect(plant({ priority: 1 })).rejects.toThrow(REFUSED);
  });

  it.each([
    "late_lead",
    "account_assigned",
    "weekly_report",
    "plays_diagnosis",
    "field_proposal",
    "lead_enriched",
    "strategy_icp",
  ])("an AE cannot insert one as %s", async (detector) => {
    await expect(plant({ detector })).rejects.toThrow(REFUSED);
  });

  it("an AE cannot insert one in another company", async () => {
    await expect(plant({ org_id: B })).rejects.toThrow(REFUSED);
  });

  it.each([
    ["setup_question", null],
    ["setup_question", U.aeA],
    ["account_cooling", U.aeA],
  ])("the browser's own inserts still pass: %s for %s", async (detector, user_id) => {
    await plant({ detector, user_id });
    await plant({ detector, user_id, priority: 3 });
  });

  it("there is a single insert policy, so nothing else widens it", async () => {
    expect(
      await rows(
        `select policyname from pg_policies where schemaname = 'public' and tablename = 'suggestions' and cmd = 'INSERT'`,
      ),
    ).toEqual([{ policyname: "org insert" }]);
  });

  it("the server still writes urgent suggestions for anyone", async () => {
    await asUser(
      null,
      `insert into suggestions (org_id, user_id, detector, dedupe_key, priority, title) values ($1,$2,'late_lead','srv-p1',1,'t')`,
      [A, U.ownerA],
    );
  });
});

describe("CA4: a pending action stays as its author left it", () => {
  it.each([
    ["tool", "'delete_account'"],
    ["args", "'{}'::jsonb"],
    ["summary", "'Inocente'"],
    ["user_id", `'${U.ownerA}'`],
  ])("an AE cannot change %s of their own pending action", async (column, value) => {
    const id = await pending(U.aeA);
    await expect(
      asUser(U.aeA, `update agent_pending_actions set ${column} = ${value} where id = $1`, [id]),
    ).rejects.toThrow(DENIED);
  });

  it("inserts their own and records the decision", async () => {
    const [row] = await asUser(
      U.aeA,
      `insert into agent_pending_actions (org_id, user_id, tool, args, summary) values ($1,$2,'create_task','{}','s') returning id`,
      [A, U.aeA],
    );
    await asUser(
      U.aeA,
      `update agent_pending_actions set status = 'confirmed', result = 'Hecho', decided_at = now() where id = $1`,
      [row!.id],
    );
    expect(await one("select * from agent_pending_actions where id = $1", [row!.id])).toMatchObject(
      {
        status: "confirmed",
        result: "Hecho",
      },
    );
  });

  it("cannot insert one in someone else's name", async () => {
    await expect(
      asUser(
        U.aeA,
        `insert into agent_pending_actions (org_id, user_id, tool) values ($1,$2,'create_task')`,
        [A, U.ownerA],
      ),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("CA5: company B neither sees nor touches company A", () => {
  it("the Owner of B reads nothing of A and their updates reach no row", async () => {
    const s = await planted();
    const p = await pending(U.aeA);
    for (const table of ["suggestions", "agent_pending_actions"])
      expect(await asUser(U.ownerB, `select 1 from ${table} where org_id = $1`, [A])).toEqual([]);
    expect(
      await asUser(
        U.ownerB,
        `update suggestions set status = 'dismissed' where id = $1 returning id`,
        [s],
      ),
    ).toEqual([]);
    expect(
      await asUser(
        U.ownerB,
        `update agent_pending_actions set status = 'confirmed' where id = $1 returning id`,
        [p],
      ),
    ).toEqual([]);
    expect((await get(s)).status).toBe("pending");
    expect(B).not.toBe(A);
  });
});

describe("CA6: the migration is re-runnable", () => {
  it("running 0118 again leaves the same column privileges", async () => {
    const before = await privileges();
    await db.exec(readFileSync(`${REPO}/drizzle/migrations/${FILE}`, "utf8"));
    expect(await privileges()).toEqual(before);
  });

  it("anon keeps no privilege, authenticated no table-wide write, service_role everything", async () => {
    expect((await privileges()).filter((p) => p.grantee === "anon")).toEqual([]);
    for (const t of ["suggestions", "agent_pending_actions"]) {
      for (const p of ["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE"]) {
        const has = async (role: string) =>
          (await one(`select has_table_privilege($1, $2, $3) as ok`, [role, `public.${t}`, p])).ok;
        expect(await has("anon"), `anon ${p} ${t}`).toBe(false);
        expect(await has("service_role"), `service_role ${p} ${t}`).toBe(true);
      }
    }
    const columns = async (table: string, privilege: string) =>
      (await privileges())
        .filter(
          (p) =>
            p.grantee === "authenticated" &&
            p.table_name === table &&
            p.privilege_type === privilege,
        )
        .map((p) => p.column_name)
        .sort();
    expect(await columns("suggestions", "UPDATE")).toEqual(
      ["snoozed_until", "status", "updated_at", "user_id"].sort(),
    );
    expect(await columns("suggestions", "INSERT")).toEqual(
      ["body", "dedupe_key", "detector", "link", "org_id", "priority", "title", "user_id"].sort(),
    );
    expect(await columns("agent_pending_actions", "UPDATE")).toEqual(
      ["decided_at", "result", "status"].sort(),
    );
  });
});
