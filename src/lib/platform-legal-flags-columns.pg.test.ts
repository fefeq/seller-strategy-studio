// @vitest-environment node
// Migration 0115: members read the legal pause (key, paused, reason, updated_at) but not updated_by. Runs 0101 and 0115
// on an in-process Postgres (PGlite) with fictional people; never touches a real database.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, REPO, seed, U } from "@/test/pg-harness";

type Db = Awaited<ReturnType<typeof build>>;
const sql = (f: string) => readFileSync(`${REPO}/drizzle/migrations/${f}`, "utf8");

describe("0115 platform_legal_flags columns", () => {
  let db: Db;

  beforeAll(async () => {
    db = await build();
    await seed(db);
    await db.exec(
      `create function public.is_platform_admin(_uid uuid) returns boolean language sql stable as $$ select false $$;`,
    );
    await db.exec(sql("0101_platform_legal_flags.sql"));
    await db.exec(sql("0115_platform_legal_flags_columns.sql"));
  });

  it("a member reads the pause and its reason, as the app does", async () => {
    const r = await as(db, U.aeA, () =>
      db.query<{ paused: boolean }>(
        `select paused, reason, updated_at from public.platform_legal_flags where key = 'linkedin_extraction'`,
      ),
    );
    expect(r.rows[0]?.paused).toBe(true);
  });

  it("a member cannot read who changed it", async () => {
    await expect(
      as(db, U.aeA, () => db.query(`select updated_by from public.platform_legal_flags`)),
    ).rejects.toThrow();
    await expect(
      as(db, U.aeA, () => db.query(`select * from public.platform_legal_flags`)),
    ).rejects.toThrow();
  });

  it("the service role still reads everything and the migration runs twice", async () => {
    await db.exec(sql("0115_platform_legal_flags_columns.sql"));
    const r = await as(db, null, () =>
      db.query(`select updated_by from public.platform_legal_flags`),
    );
    expect(r.rows).toHaveLength(1);
  });
});
