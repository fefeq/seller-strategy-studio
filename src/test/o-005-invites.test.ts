// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in the other .pg tests */
// specs/o-005-invitaciones (CA1–CA4, S3), migration 0128: an invitation becomes a membership only when the invited
// address is verified. Runs on an in-process Postgres (PGlite) with fictional people; auth.users is simulated here,
// without touching the harness build().
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, migrate, REPO } from "@/test/pg-harness";

const FILE = "0128_invites_require_verified_email.sql";
type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
let A: string;
let B: string;
const rows = async (sql: string) => (await db.query(sql)).rows as Record<string, any>[];

const ID = (n: number) => `00000000-0000-4000-8000-00000000c${String(n).padStart(3, "0")}`;
const NEW = ID(1); // signs up with an invited address, unverified
const GOOGLE = ID(2); // arrives already verified (Google)
const OLD = ID(3); // existing confirmed person who already has a company
const UPPER = ID(4); // address stored with capitals in the invitation
const OTHER = ID(5); // someone with no invitation

const signUp = (id: string, email: string, confirmed: boolean) =>
  db.exec(
    `insert into auth.users (id, email, email_confirmed_at) values ('${id}', '${email}', ${confirmed ? "now()" : "null"})`,
  );
const confirm = (id: string) =>
  db.exec(`update auth.users set email_confirmed_at = now() where id = '${id}'`);
const accept = (uid: string | null) =>
  as(db, uid, async () => (await rows("select public.accept_invites() as n"))[0]!.n as number);
const members = (uid: string) =>
  rows(`select org_id, role from org_members where user_id = '${uid}' order by role`);
const invite = (org: string, email: string, role: string, at = "now()") =>
  db.exec(
    `insert into org_invites (org_id, email, role, created_at) values ('${org}', '${email}', '${role}', ${at})`,
  );
const profile = async (uid: string) =>
  (await rows(`select * from profiles where id = '${uid}'`))[0];
const pending = async () =>
  (await rows("select count(*)::int n from org_invites where accepted_at is null"))[0]!.n as number;

beforeAll(async () => {
  db = await build();
  await db.exec(`
    alter table public.profiles add column email text;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  `);
  // 0002 §§8–9 as the real database has them (the old accept_invites / handle_new_user), then the trigger of 0000.
  const s0002 = readFileSync(
    `${REPO}/drizzle/migrations/0002_multitenant_organizations.sql`,
    "utf8",
  );
  const create = s0002.slice(
    s0002.indexOf("create table public.org_invites"),
    s0002.indexOf("alter table public.org_invites enable"),
  );
  await db.exec(create.slice(0, create.indexOf("create unique index")));
  await db.exec(
    create.slice(
      create.indexOf("create unique index"),
      create.indexOf("\n", create.indexOf("create unique index")),
    ),
  );
  await db.exec(
    `grant select, insert, delete on public.org_invites to authenticated; grant all on public.org_invites to service_role;`,
  );
  const from = s0002.indexOf("-- 8. Accept pending invites");
  await db.exec(s0002.slice(from, s0002.indexOf("comment on table public.user_roles")));
  await db.exec(
    `create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();`,
  );
  A = (await rows("insert into organizations (name) values ('Empresa A') returning id"))[0]!.id;
  B = (await rows("insert into organizations (name) values ('Empresa B') returning id"))[0]!.id;
  // An existing confirmed person with a company of their own.
  await signUp(OLD, "vieja@example.test", true);
  await db.exec(
    `insert into org_members (org_id, user_id, role) values ('${B}', '${OLD}', 'owner'); update profiles set current_org_id = '${B}' where id = '${OLD}'`,
  );
  await migrate(db, [FILE]);
  await migrate(db, [FILE]); // re-runnable
}, 60_000);

describe("0128 an invitation needs a verified address", () => {
  it("CA1: signing up unverified creates the profile but no membership and keeps the invitation pending", async () => {
    await invite(A, "nueva@example.test", "sdr");
    await signUp(NEW, "nueva@example.test", false);
    expect(await profile(NEW)).toMatchObject({ id: NEW, email: "nueva@example.test" });
    expect((await profile(NEW))!.current_org_id).toBeNull();
    expect(await members(NEW)).toEqual([]);
    expect(await pending()).toBe(1);
  });

  it("accept_invites without a verified address returns 0 and writes nothing", async () => {
    expect(await accept(NEW)).toBe(0);
    expect(await members(NEW)).toEqual([]);
    expect(await pending()).toBe(1);
    expect((await profile(NEW))!.current_org_id).toBeNull();
  });

  it("CA2: once verified, accept_invites joins the company with the invited role and current company", async () => {
    await confirm(NEW);
    expect(await accept(NEW)).toBe(1);
    expect(await members(NEW)).toEqual([{ org_id: A, role: "sdr" }]);
    expect((await profile(NEW))!.current_org_id).toBe(A);
    expect(await pending()).toBe(0);
  });

  it("is idempotent: a second call adds nothing", async () => {
    expect(await accept(NEW)).toBe(0);
    expect(await members(NEW)).toHaveLength(1);
  });

  it("an address that arrives already verified (Google) joins on the first accept_invites, not on sign-up", async () => {
    await invite(A, "google@example.test", "ae");
    await signUp(GOOGLE, "google@example.test", true);
    expect(await members(GOOGLE)).toEqual([]);
    expect(await pending()).toBe(1);
    expect(await accept(GOOGLE)).toBe(1);
    expect(await members(GOOGLE)).toEqual([{ org_id: A, role: "ae" }]);
  });

  it("CA3: an existing verified person is added to the new company and keeps their current one", async () => {
    await invite(A, "vieja@example.test", "cs");
    expect(await accept(OLD)).toBe(1);
    expect(await members(OLD)).toEqual([
      { org_id: B, role: "owner" },
      { org_id: A, role: "cs" },
    ]);
    expect((await profile(OLD))!.current_org_id).toBe(B);
  });

  it("with several invitations, the oldest one becomes the current company", async () => {
    const X = ID(6);
    await invite(B, "dos@example.test", "marketing", "now() - interval '2 days'");
    await invite(A, "dos@example.test", "se", "now() - interval '1 day'");
    await signUp(X, "dos@example.test", true);
    expect(await accept(X)).toBe(2);
    expect((await profile(X))!.current_org_id).toBe(B);
  });

  it("matches the address ignoring capitals", async () => {
    await invite(A, "Mayus@Example.TEST", "enablement");
    await signUp(UPPER, "mayus@example.test", true);
    expect(await accept(UPPER)).toBe(1);
    expect(await members(UPPER)).toEqual([{ org_id: A, role: "enablement" }]);
  });

  it("returns 0 for someone without an invitation and for no session at all", async () => {
    await signUp(OTHER, "sin-invitacion@example.test", true);
    expect(await accept(OTHER)).toBe(0);
    // authenticated role but no jwt sub (auth.uid() is null)
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '', false);`);
    try {
      expect((await rows("select public.accept_invites() as n"))[0]!.n).toBe(0);
    } finally {
      await db.exec("reset role");
    }
    expect(await accept("00000000-0000-4000-8000-00000000ffff")).toBe(0); // a session with no auth.users row
  });

  it("does not trust the JWT address: a forged email claim cannot take another person's invitation", async () => {
    await invite(A, "victima@example.test", "owner");
    await db.exec(
      `create or replace function auth.jwt() returns jsonb language sql stable as $$ select '{"email":"victima@example.test"}'::jsonb $$`,
    );
    expect(await accept(OTHER)).toBe(0);
    expect(await members(OTHER)).toEqual([]);
    expect(await pending()).toBe(1);
  });

  it("anon cannot execute accept_invites; authenticated can", async () => {
    const [r] = await rows(`select
      has_function_privilege('anon', 'public.accept_invites()', 'execute') as anon,
      has_function_privilege('authenticated', 'public.accept_invites()', 'execute') as auth,
      has_function_privilege('public', 'public.accept_invites()', 'execute') as pub`);
    expect(r).toEqual({ anon: false, auth: true, pub: false });
  });

  it("both functions stay security definer with search_path = public", async () => {
    const r = await rows(`select proname, prosecdef, proconfig::text cfg from pg_proc
      where pronamespace = 'public'::regnamespace and proname in ('accept_invites','handle_new_user') order by proname`);
    expect(r).toEqual([
      { proname: "accept_invites", prosecdef: true, cfg: "{search_path=public}" },
      { proname: "handle_new_user", prosecdef: true, cfg: "{search_path=public}" },
    ]);
  });

  it("CA4: applying the migration again changes no rows", async () => {
    const count = async () =>
      (
        await rows(`select (select count(*) from org_members)::int m, (select count(*) from org_invites)::int i,
        (select count(*) from org_invites where accepted_at is null)::int p`)
      )[0];
    const before = await count();
    await migrate(db, [FILE]);
    expect(await count()).toEqual(before);
  });
});
