// @vitest-environment node
// specs/onboarding-v3: the migrations of this lot on an in-process Postgres (PGlite) with two fictional companies.
// Nothing here touches a real database. See src/test/pg-harness.ts for what the harness models.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { as, build, migrate, seed, U } from "@/test/pg-harness";

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string;
let B: string;
const rows = async (sql: string, params?: unknown[]) =>
  // rows are free-shaped SQL results
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (await db.query(sql, params)).rows as Record<string, any>[];

beforeEach(async () => {
  db = await build();
  ({ A, B } = await seed(db));
}, 60_000);
afterEach(async () => {
  await db?.close();
});

describe("0109 onboarding basics", () => {
  beforeEach(async () => {
    // onboarding_sessions as 0052 + 0053 + 0086 leave it (the columns this migration touches and the policy).
    await db.exec(`
      create table public.onboarding_sessions (
        id uuid primary key default gen_random_uuid(), org_id uuid not null, user_id uuid not null,
        step text not null default 'depth', depth text not null default 'standard', diagnosis jsonb,
        completed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
        unique (org_id, user_id));
      alter table public.onboarding_sessions enable row level security;
      grant select, insert, update on public.onboarding_sessions to authenticated;
      create policy "Own onboarding in my company" on public.onboarding_sessions for all to authenticated
        using (user_id = auth.uid() and exists (select 1 from public.org_members m where m.org_id = onboarding_sessions.org_id and m.user_id = auth.uid()))
        with check (user_id = auth.uid() and exists (select 1 from public.org_members m where m.org_id = onboarding_sessions.org_id and m.user_id = auth.uid()));`);
    await migrate(db, ["0109_onboarding_basics.sql"]);
  });

  it("a new session starts at the core questions and keeps its answers; each person only sees their own", async () => {
    await as(db, U.ownerA, () =>
      db.query(
        `insert into onboarding_sessions (org_id, user_id, basics) values ($1, $2, '{"maturity":"starting","sells":"x","buyer":"y","how":"z"}')`,
        [A, U.ownerA],
      ),
    );
    const [s] = await rows("select step, basics from onboarding_sessions");
    expect(s!.step).toBe("basics");
    expect(s!.basics.maturity).toBe("starting");
    expect(await as(db, U.aeA, () => rows("select id from onboarding_sessions"))).toHaveLength(0);
    // nobody writes another company's session
    await expect(
      as(db, U.ownerB, () =>
        db.query("insert into onboarding_sessions (org_id, user_id) values ($1, $2)", [
          A,
          U.ownerB,
        ]),
      ),
    ).rejects.toThrow();
    expect(B).toBeTruthy();
  });
});

describe("0110 ICP example accounts (D14, CA15)", () => {
  beforeEach(async () => {
    await migrate(db, ["0110_icp_example_accounts.sql"]);
  });

  it("an ICP keeps its examples as a list and no account row is created", async () => {
    await as(db, U.ownerA, () =>
      db.query(
        `insert into icp_profiles (name, example_accounts) values ('Agencias', '[{"name":"Agencia B2B","why":"Publica a diario"}]')`,
      ),
    );
    const [icp] = await rows("select example_accounts from icp_profiles");
    expect(icp!.example_accounts).toEqual([{ name: "Agencia B2B", why: "Publica a diario" }]);
    expect(await rows("select id from accounts")).toHaveLength(0);
    // existing and new ICPs without examples get an empty list
    await as(db, U.ownerA, () => db.query("insert into icp_profiles (name) values ('Otro')"));
    expect(
      (await rows("select example_accounts from icp_profiles where name = 'Otro'"))[0]!
        .example_accounts,
    ).toEqual([]);
  });

  it("rejects anything that is not a short list", async () => {
    await expect(
      as(db, U.ownerA, () =>
        db.query(`insert into icp_profiles (name, example_accounts) values ('X', '{"name":"a"}')`),
      ),
    ).rejects.toThrow(/icp_profiles_example_accounts_array/);
    const eleven = JSON.stringify(Array.from({ length: 11 }, (_, i) => ({ name: `E${i}` })));
    await expect(
      as(db, U.ownerA, () =>
        db.query("insert into icp_profiles (name, example_accounts) values ('Y', $1)", [eleven]),
      ),
    ).rejects.toThrow(/icp_profiles_example_accounts_array/);
  });
});
