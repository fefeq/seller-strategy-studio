// specs/tanda-detalles-fede CA4: the ingest says whether a LEAD was created; `status` speaks of the deal on a sales
// stage, so it cannot be used to count the leads that got in. Fictional data, no network.
import { describe, expect, it } from "vitest";
import { normalizeLead } from "@/lib/leads";
import { ingestLead } from "@/lib/leads-ingest";

/** Every read finds nothing but what `found` holds; every insert returns a new id. */
function fakeDb(found: Record<string, unknown> = {}) {
  const chain = (table: string, inserting: boolean): object =>
    new Proxy(
      {},
      {
        get: (_t, prop: string) => {
          const result = () => ({
            data: inserting ? { id: `new-${table}`, stage: "demo" } : (found[table] ?? null),
            error: null,
          });
          if (prop === "then")
            return (f: (v: unknown) => unknown) => Promise.resolve(result()).then(f);
          if (prop === "single" || prop === "maybeSingle") return async () => result();
          return () => chain(table, inserting || prop === "insert");
        },
      },
    );
  return { from: (t: string) => chain(t, false) } as unknown as Parameters<typeof ingestLead>[0];
}
const lead = (etapa: string) => {
  const n = normalizeLead(
    { empresa: "Ficticia SA", etapa },
    { defaultStage: "new", source: "CSV" },
  );
  if ("error" in n) throw new Error(n.error);
  return n.lead;
};
const stages = [
  { key: "demo", label: "Demo", position: 1, kind: "open", board_group: "open", probability: 30 },
] as never;
const run = (etapa: string, found?: Record<string, unknown>) =>
  ingestLead(fakeDb(found), { orgId: "o1", segments: [], stages }, lead(etapa));

describe("ingestLead · leadCreated", () => {
  it("a new lead before any deal", async () => {
    expect((await run("Nuevo")).leadCreated).toBe(true);
  });
  it("a lead that was already there", async () => {
    const r = await run("Nuevo", { leads: { id: "l1", stage: "new" } });
    expect([r.status, r.leadCreated]).toEqual(["updated", false]);
  });
  it("a new deal for a lead that was already there creates no lead", async () => {
    const r = await run("Demo", { leads: { id: "l1", stage: "sql" } });
    expect([r.status, r.leadCreated]).toEqual(["created", false]);
  });
  it("a new deal with its lead", async () => {
    expect((await run("Demo")).leadCreated).toBe(true);
  });
});
