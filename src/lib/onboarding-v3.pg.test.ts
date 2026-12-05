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

describe("0111 products → business line (D7, CA9)", () => {
  beforeEach(async () => {
    // business_lines as 0095 creates it, and products with the columns and company policies it has.
    await migrate(db, ["0095_business_lines_integrity.sql"]);
    await db.exec(`
      create table public.products (id uuid primary key default gen_random_uuid(), org_id uuid not null default public.current_org(),
        name text not null, price numeric not null default 0, cost numeric, billing text not null default 'annual',
        active boolean not null default true, created_at timestamptz not null default now());
      alter table public.products enable row level security;
      grant select, insert, update, delete on public.products to authenticated;
      create policy "org all" on public.products for all to authenticated
        using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));`);
    await migrate(db, ["0111_products_business_line.sql"]);
  });

  const line = (user: string) =>
    as(
      db,
      user,
      async () =>
        (
          await db.query<{ id: string }>(
            "insert into business_lines(model,acv,friction,stage,name) values('b2b',2380,'committee','early','Agencias') returning id",
          )
        ).rows[0]!.id,
    );

  it("links a product to a line of its company; deleting the line leaves the product without one", async () => {
    const l = await line(U.ownerA);
    const p = await as(
      db,
      U.ownerA,
      async () =>
        (
          await db.query<{ id: string }>(
            "insert into products(name, price, business_line_id) values('Plan Agencia', 199, $1) returning id",
            [l],
          )
        ).rows[0]!.id,
    );
    expect(
      (await rows("select business_line_id from products where id = $1", [p]))[0]!.business_line_id,
    ).toBe(l);
    await db.query("delete from business_lines where id = $1", [l]);
    const [after] = await rows("select business_line_id, org_id from products where id = $1", [p]);
    expect(after!.business_line_id).toBeNull();
    expect(after!.org_id).toBe(A);
  });

  it("never links a product to another company's line", async () => {
    const other = await line(U.ownerB);
    await expect(
      as(db, U.ownerA, () =>
        db.query("insert into products(name, business_line_id) values('Plan', $1)", [other]),
      ),
    ).rejects.toThrow(/products_business_line_same_org/);
  });
});

describe("0112 company AI key (D5, CA7)", () => {
  beforeEach(async () => {
    await migrate(db, ["0112_org_ai_keys.sql"]);
    await db.query(
      "insert into org_ai_keys (org_id, key_sealed, set_by) values ($1, 'v1:aXY=:Y3Q=', $2)",
      [A, U.ownerA],
    );
  });

  it("nobody signed in can read or write the sealed key, not even the Owner", async () => {
    for (const u of [U.ownerA, U.aeA, U.ownerB])
      await expect(as(db, u, () => db.query("select key_sealed from org_ai_keys"))).rejects.toThrow(
        /permission denied/,
      );
    await expect(
      as(db, U.ownerA, () =>
        db.query("update org_ai_keys set key_sealed = 'v1:x:y' where org_id = $1", [A]),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(db, U.ownerB, () =>
        db.query("insert into org_ai_keys (org_id, key_sealed) values ($1, 'v1:x:y')", [B]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("members see only whether there is a key and its state; other companies see nothing", async () => {
    const mine = await as(db, U.aeA, () => rows("select * from org_ai_key_status($1)", [A]));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ provider: "openrouter", status: "ok", set_by: U.ownerA });
    expect(Object.keys(mine[0]!)).not.toContain("key_sealed");
    expect(await as(db, U.ownerB, () => rows("select * from org_ai_key_status($1)", [A]))).toEqual(
      [],
    );
    expect(await as(db, U.ownerB, () => rows("select * from org_ai_key_status($1)", [B]))).toEqual(
      [],
    );
  });

  it("the service role keeps one sealed key per company and only known states", async () => {
    await expect(
      db.query("insert into org_ai_keys (org_id, key_sealed) values ($1, 'sk-or-v1-plain')", [B]),
    ).rejects.toThrow(/org_ai_keys_key_sealed_check/);
    await expect(
      db.query("update org_ai_keys set status = 'raro' where org_id = $1", [A]),
    ).rejects.toThrow(/org_ai_keys_status_check/);
  });
});
