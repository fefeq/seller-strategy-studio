// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- rows come back from SQL untyped, as in the other .pg tests */
// specs/recorrido-guiado S3/S10 (T22), migration 0124: each person reads and writes only their own tour state. Runs on
// an in-process Postgres (PGlite) with fictional users and never touches a real database.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, migrate, seed, U } from "@/test/pg-harness";

const FILE = "0124_user_tour_state.sql";
const DENIED = /permission denied/;
const RLS = /row-level security/;

type Db = Awaited<ReturnType<typeof build>>;
let db: Db;
const rows = async (sql: string) => (await db.query(sql)).rows as Record<string, any>[];
const asUser = (uid: string | null, sql: string) => as(db, uid, () => rows(sql));
async function asAnon(sql: string) {
  await db.exec("set role anon");
  try {
    return await rows(sql);
  } finally {
    await db.exec("reset role");
  }
}
const upsert = (uid: string, set: string) =>
  `insert into user_tour_state (user_id, last_step) values ('${uid}', ${set})
   on conflict (user_id) do update set last_step = excluded.last_step returning *`;

beforeAll(async () => {
  db = await build();
  await seed(db);
  await migrate(db, [FILE]);
  await migrate(db, [FILE]); // re-runnable
}, 60_000);

describe("0124 user_tour_state", () => {
  it("lets a person create, read, update and upsert their own row", async () => {
    await asUser(
      U.ownerA,
      `insert into user_tour_state (user_id, seen_at) values ('${U.ownerA}', now())`,
    );
    await asUser(
      U.ownerA,
      `update user_tour_state set dismissed_at = now() where user_id = '${U.ownerA}'`,
    );
    await asUser(U.ownerA, upsert(U.ownerA, "'agent'"));
    // The same account from another device sees «No mostrar más».
    const [mine] = await asUser(U.ownerA, "select * from user_tour_state");
    expect(mine).toMatchObject({ user_id: U.ownerA, last_step: "agent" });
    expect(mine!.dismissed_at).not.toBeNull();
    expect(mine!.seen_at).not.toBeNull();
  });

  it("never lets another person, even of the same company, read or write it", async () => {
    expect(await asUser(U.aeA, "select * from user_tour_state")).toEqual([]);
    expect(
      await asUser(
        U.aeA,
        `update user_tour_state set last_step = 'x' where user_id = '${U.ownerA}' returning *`,
      ),
    ).toEqual([]);
    await expect(asUser(U.aeA, upsert(U.ownerA, "'x'"))).rejects.toThrow(RLS);
    await expect(
      asUser(U.aeA, `insert into user_tour_state (user_id) values ('${U.ownerB}')`),
    ).rejects.toThrow(RLS);
    // Nobody can hand their row over to someone else.
    await asUser(U.aeA, upsert(U.aeA, "'home-today'"));
    await expect(
      asUser(
        U.aeA,
        `update user_tour_state set user_id = '${U.ownerB}' where user_id = '${U.aeA}'`,
      ),
    ).rejects.toThrow(RLS);
    const [owner] = await rows(
      `select last_step from user_tour_state where user_id = '${U.ownerA}'`,
    );
    expect(owner!.last_step).toBe("agent");
  });

  it("gives anon nothing and authenticated no delete", async () => {
    await expect(asAnon("select * from user_tour_state")).rejects.toThrow(DENIED);
    await expect(
      asAnon(`insert into user_tour_state (user_id) values ('${U.ownerB}')`),
    ).rejects.toThrow(DENIED);
    await expect(asAnon("update user_tour_state set last_step = 'x'")).rejects.toThrow(DENIED);
    await expect(asAnon("delete from user_tour_state")).rejects.toThrow(DENIED);
    await expect(asUser(U.ownerA, "delete from user_tour_state")).rejects.toThrow(DENIED);
  });

  it("leaves exactly the grants of the spec (S3), with RLS on and three own-row policies", async () => {
    const grants = await rows(
      `select grantee, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and table_name = 'user_tour_state'
         and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')`,
    );
    const of = (who: string) =>
      grants.filter((g) => g.grantee === who).map((g) => g.privilege_type as string);
    expect(of("anon")).toEqual([]);
    expect(of("PUBLIC")).toEqual([]);
    expect(of("authenticated").sort()).toEqual(["INSERT", "SELECT", "UPDATE"]);
    expect(of("service_role")).toEqual(
      expect.arrayContaining(["SELECT", "INSERT", "UPDATE", "DELETE"]),
    );
    const [rel] = await rows(
      "select relrowsecurity from pg_class where oid = 'public.user_tour_state'::regclass",
    );
    expect(rel!.relrowsecurity).toBe(true);
    const policies = await rows(
      "select cmd, roles::text as roles from pg_policies where tablename = 'user_tour_state' order by cmd",
    );
    expect(policies).toEqual([
      { cmd: "INSERT", roles: "{authenticated}" },
      { cmd: "SELECT", roles: "{authenticated}" },
      { cmd: "UPDATE", roles: "{authenticated}" },
    ]);
  });

  it("takes a last_step of at most 64 characters (O1)", async () => {
    await asUser(U.ownerA, upsert(U.ownerA, `'${"x".repeat(64)}'`));
    await asUser(U.ownerA, upsert(U.ownerA, "null"));
    await expect(asUser(U.ownerA, upsert(U.ownerA, `'${"x".repeat(65)}'`))).rejects.toThrow(
      /user_tour_state_last_step_length/,
    );
    await expect(
      asUser(U.ownerA, `update user_tour_state set last_step = repeat('x', 65)`),
    ).rejects.toThrow(/check constraint/);
  });

  it("sets updated_at itself on every update, whatever the client sends (O1)", async () => {
    await db.exec(`insert into user_tour_state (user_id) values ('${U.ownerB}')`);
    const stamp = async () =>
      (
        await rows(`select updated_at, now() - updated_at < interval '1 minute' as fresh
        from user_tour_state where user_id = '${U.ownerB}'`)
      )[0]!;
    expect((await stamp()).fresh).toBe(true);
    await asUser(U.ownerB, `update user_tour_state set updated_at = '2000-01-01'`);
    expect((await stamp()).fresh).toBe(true);
    await asUser(
      U.ownerB,
      `insert into user_tour_state (user_id, last_step) values ('${U.ownerB}', 'agent')
      on conflict (user_id) do update set last_step = excluded.last_step, updated_at = '2000-01-01'`,
    );
    expect((await stamp()).fresh).toBe(true);
    const triggers = await rows(
      "select tgname from pg_trigger where tgrelid = 'public.user_tour_state'::regclass and not tgisinternal",
    );
    expect(triggers).toEqual([{ tgname: "user_tour_state_updated_at" }]);
  });

  it("goes away with the profile and is appended after 0123 in the journal", async () => {
    await db.exec(`delete from profiles where id = '${U.aeA}'`);
    expect(await rows(`select * from user_tour_state where user_id = '${U.aeA}'`)).toEqual([]);
    const { entries } = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
    const at = entries.findIndex((e: { tag: string }) => e.tag === "0124_user_tour_state");
    // Appended right after 0123 without renumbering; later entries (e.g. Lovable's comment-only 0125) may follow.
    expect(entries[at]).toMatchObject({ idx: 122 });
    expect(entries[at - 1]).toMatchObject({
      idx: 121,
      tag: "0123_strategy_changes_permissions_comment",
    });
  });
});
