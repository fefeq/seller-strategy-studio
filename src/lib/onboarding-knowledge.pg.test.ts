// @vitest-environment node
// specs/onboarding-v2 · D13, D21 · T20, T25: with the real audit trigger and the policies of knowledge_docs, what the
// job writes keeps `updated_by` empty, a person's edit sets it, the whole team reads it and only the Owner deletes it.
// The table below is a reduced copy; set_audit() (the version in force) and the policies are read from the migrations.
import { beforeAll, describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { as, build, seed, U } from "@/test/pg-harness";

let db: Awaited<ReturnType<typeof build>>;
let A: string;

beforeAll(async () => {
  db = await build();
  ({ A } = await seed(db));
  const sql = readFileSync("drizzle/migrations/0002_multitenant_organizations.sql", "utf8");
  const policies = sql
    .split("\n")
    .filter((l) => /^create policy .* on public\.knowledge_docs /.test(l));
  expect(policies).toHaveLength(4);
  // D21 depends on what set_audit() does: run the migration's own function (over the harness one), check that it is
  // attached to knowledge_docs there and that no later migration redefines it for another meaning of updated_by.
  const origin = readFileSync("drizzle/migrations/0000_migration.sql", "utf8");
  // 0002 redefines it (multi-company): that is the version in force.
  const audit = sql.match(/create or replace function public\.set_audit\(\)[\s\S]*?end \$\$;/)?.[0];
  expect(audit).toContain("new.updated_by := coalesce(auth.uid(), new.updated_by);");
  expect(origin).toMatch(/foreach t in array array\['knowledge_docs',[\s\S]*?t\|\|'_audit'/);
  const redefined = readdirSync("drizzle/migrations").filter(
    (f) =>
      f.endsWith(".sql") &&
      f > "0002_multitenant_organizations.sql" &&
      /function\s+(public\.)?"?set_audit"?\s*\(\)\s*returns/i.test(
        readFileSync(`drizzle/migrations/${f}`, "utf8"),
      ),
  );
  await db.exec(`
    create table public.knowledge_docs (
      id uuid primary key default gen_random_uuid(), section text not null, title text not null,
      body text not null default '', scope text not null default 'team', created_by uuid, updated_by uuid,
      created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
      org_id uuid default public.current_org(), mandatory boolean not null default false);
    ${audit}
    create trigger knowledge_docs_audit before insert or update on public.knowledge_docs
      for each row execute function public.set_audit();
    alter table public.knowledge_docs enable row level security;
    grant select, insert, update, delete on public.knowledge_docs to authenticated;
    grant all on public.knowledge_docs to service_role;
    ${policies.join("\n")}
  `);
  expect(redefined).toEqual([]);
}, 60_000);

const row = async (title: string) =>
  (
    await db.query<{ updated_by: string | null; created_by: string; body: string }>(
      "select updated_by, created_by, body from knowledge_docs where title = $1",
      [title],
    )
  ).rows[0]!;

describe("knowledge_docs written by the reading", () => {
  it("T20: the job's insert and refresh leave updated_by empty; a person's edit sets it for good", async () => {
    await as(db, null, () =>
      db.query(
        "insert into knowledge_docs (org_id, created_by, section, scope, title, body) values ($1,$2,'company','team','T','a')",
        [A, U.ownerA],
      ),
    );
    expect(await row("T")).toMatchObject({ updated_by: null, created_by: U.ownerA });
    await as(db, null, () =>
      db.query("update knowledge_docs set body = 'b' where title = 'T' and updated_by is null"),
    );
    expect((await row("T")).updated_by).toBeNull();
    // What /hub does: an update with the person's session.
    await as(db, U.aeA, () => db.query("update knowledge_docs set body = 'mía' where title = 'T'"));
    expect((await row("T")).updated_by).toBe(U.aeA);
    const again = await as(db, null, () =>
      db.query("update knowledge_docs set body = 'c' where title = 'T' and updated_by is null"),
    );
    expect(again.affectedRows).toBe(0);
    expect((await row("T")).body).toBe("mía");
  });

  it("T25: the AE of the company reads it, the other company does not, only the Owner deletes it", async () => {
    const seen = async (u: string) =>
      (await as(db, u, () => db.query("select 1 from knowledge_docs where title = 'T'"))).rows
        .length;
    expect(await seen(U.aeA)).toBe(1);
    expect(await seen(U.ownerB)).toBe(0);
    const del = (u: string) =>
      as(db, u, () => db.query("delete from knowledge_docs where title = 'T'"));
    expect((await del(U.aeA)).affectedRows).toBe(0);
    expect((await del(U.ownerA)).affectedRows).toBe(1);
  });
});
