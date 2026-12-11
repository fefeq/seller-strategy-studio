// @vitest-environment node
// tope-ia-usd CA1 and CA7: migration 0120 adds the monthly AI cap in USD to org_budgets, on top of the real 0041
// (table, check, grants and «only the Owner writes» policies), without touching the EUR limit.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { REPO, U, as, build, migrate, seed } from "@/test/pg-harness";

const FILE = "0120_org_budgets_ai_limit_usd.sql";
// The org_budgets part of 0041 (the rest of the file creates integration_usage, not needed here).
const budgets = () =>
  readFileSync(`${REPO}/drizzle/migrations/0041_orchestrator_budget_usage.sql`, "utf8").split(
    "CREATE TABLE public.integration_usage",
  )[0]!;

describe(FILE, () => {
  let db: Awaited<ReturnType<typeof build>>;
  let A = "";
  const row = async () =>
    (
      await db.query(
        `select monthly_limit, ai_monthly_limit_usd from org_budgets where org_id='${A}'`,
      )
    ).rows[0] as { monthly_limit: string | null; ai_monthly_limit_usd: string | null };

  beforeAll(async () => {
    db = await build();
    ({ A } = await seed(db));
    await db.exec(budgets());
    await db.exec(`insert into org_budgets (org_id, monthly_limit) values ('${A}', 50)`);
    await migrate(db, [FILE]);
  });

  it("adds the column empty and leaves the EUR limit as it was; it can run again", async () => {
    await expect(migrate(db, [FILE])).resolves.not.toThrow();
    expect(await row()).toEqual({ monthly_limit: "50", ai_monthly_limit_usd: null });
  });

  it("accepts null and zero or more, refuses a negative cap", async () => {
    for (const v of ["0", "12.5", "null"])
      await db.exec(`update org_budgets set ai_monthly_limit_usd = ${v} where org_id='${A}'`);
    await expect(
      db.exec(`update org_budgets set ai_monthly_limit_usd = -1 where org_id='${A}'`),
    ).rejects.toThrow();
  });

  it("only the Owner changes it; members read it", async () => {
    const set = (uid: string, v: number) =>
      as(db, uid, () =>
        db.query(
          `update org_budgets set ai_monthly_limit_usd = ${v} where org_id='${A}' returning org_id`,
        ),
      ) as Promise<{ rows: unknown[] }>;
    expect((await set(U.ownerA, 20)).rows).toHaveLength(1);
    expect((await set(U.aeA, 999)).rows).toHaveLength(0);
    expect((await set(U.ownerB, 999)).rows).toHaveLength(0);
    const seen = (await as(db, U.aeA, () =>
      db.query("select ai_monthly_limit_usd from org_budgets"),
    )) as { rows: { ai_monthly_limit_usd: string }[] };
    expect(seen.rows).toEqual([{ ai_monthly_limit_usd: "20" }]);
    expect((await row()).monthly_limit).toBe("50");
  });
});
