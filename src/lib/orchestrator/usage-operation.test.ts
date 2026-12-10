// G-005: the unique index on operation_id is partial, so an ON CONFLICT against it is refused by Postgres.
import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { logUsage } from "./usage";

const db = () =>
  fakeDb(
    {},
    {
      unique: { integration_usage: ["org_id", "operation_id"] },
      fail: (o) =>
        o.op === "upsert"
          ? { code: "42P10", message: "no unique or exclusion constraint matching" }
          : null,
    },
  );
const log = (d: never, ...ids: string[]) =>
  logUsage(
    { db: d, orgId: "o1", userId: "u1" },
    "find_phone",
    ids.map((operationId) => ({ service: "apollo" as const, cost: 0.17, operationId })),
    "manual",
  );

describe("logUsage with an operation id", () => {
  it("is written", async () => {
    const f = db();
    await log(f.db, "op-1");
    expect(f.tables.integration_usage).toHaveLength(1);
  });

  it("the same operation again adds nothing and does not drop its neighbours", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = db();
    await log(f.db, "op-1");
    await log(f.db, "op-1", "op-2");
    expect(f.tables.integration_usage!.map((r) => r.operation_id)).toEqual(["op-1", "op-2"]);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
