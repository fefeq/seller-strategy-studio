// @vitest-environment node
// Migration 0114 (agent_turns): records in the repo a table that was applied to the database without a migration. It runs
// on an in-process Postgres (PGlite) with fictional companies and never touches a real database. agent_conversations,
// agent_tool_calls and agent_pending_actions are reduced to the columns 0114 needs.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { as, build, REPO, seed, U } from "@/test/pg-harness";

type Db = Awaited<ReturnType<typeof build>>;
const SQL = readFileSync(`${REPO}/drizzle/migrations/0114_agent_turns.sql`, "utf8");

const turn = (org: string, user: string, extra = "") =>
  `insert into public.agent_turns (org_id, user_id, channel, mode, provider, attempts, duration_ms, cost_kind, outcome${extra ? ", cost_usd" : ""})
   values ('${org}', '${user}', 'app', 'chat', 'gemini', 1, 900, '${extra ? "measured" : "unknown"}', 'answered'${extra ? `, ${extra}` : ""})`;

describe("0114 agent_turns", () => {
  let db: Db;
  let A: string;
  let B: string;

  beforeAll(async () => {
    db = await build();
    ({ A, B } = await seed(db));
    await db.exec(`
      create table public.agent_conversations (id uuid primary key default gen_random_uuid(), org_id uuid not null);
      create table public.agent_tool_calls (id uuid primary key default gen_random_uuid(), org_id uuid not null);
      create table public.agent_pending_actions (id uuid primary key default gen_random_uuid(), org_id uuid not null);
    `);
    await db.exec(SQL);
  });

  it("runs a second time without error or changes (the live database already has everything)", async () => {
    await db.exec(SQL);
    const cols = await db.query<{ table_name: string }>(
      `select table_name from information_schema.columns where table_schema = 'public' and column_name = 'turn_id' order by 1`,
    );
    expect(cols.rows.map((r) => r.table_name)).toEqual([
      "agent_pending_actions",
      "agent_tool_calls",
    ]);
    const pols = await db.query(`select 1 from pg_policies where tablename = 'agent_turns'`);
    expect(pols.rows).toHaveLength(2);
  });

  it("a member writes and reads only their own turns in their company", async () => {
    await as(db, U.ownerA, () => db.exec(turn(A, U.ownerA, "0.002")));
    await expect(as(db, U.ownerA, () => db.exec(turn(B, U.ownerA)))).rejects.toThrow();
    await expect(as(db, U.aeA, () => db.exec(turn(A, U.ownerA)))).rejects.toThrow();
    const own = await as(db, U.ownerA, () => db.query(`select 1 from public.agent_turns`));
    expect(own.rows).toHaveLength(1);
    const other = await as(db, U.aeA, () => db.query(`select 1 from public.agent_turns`));
    expect(other.rows).toHaveLength(0);
    const foreign = await as(db, U.ownerB, () => db.query(`select 1 from public.agent_turns`));
    expect(foreign.rows).toHaveLength(0);
  });

  it("a measured cost always has a USD amount, and an unknown one never does", async () => {
    await expect(
      as(db, U.ownerA, () => db.exec(turn(A, U.ownerA).replace("'unknown'", "'measured'"))),
    ).rejects.toThrow();
    await expect(
      as(db, U.ownerA, () => db.exec(turn(A, U.ownerA, "0.01").replace("'measured'", "'unknown'"))),
    ).rejects.toThrow();
  });
});
