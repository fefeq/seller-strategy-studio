// specs/onboarding-v2 · CA6, D8, D13, D21 · T2, T5, T20: what was read stays in Conocimiento, once per source, and
// Nokko never writes over an entry a person edited (`updated_by` not null).
import { describe, expect, it } from "vitest";
import { KNOWLEDGE_BODY_MAX, knowledgeEntries, saveKnowledge } from "@/lib/onboarding-knowledge";
import type { Db } from "@/lib/org-data";

describe("knowledgeEntries", () => {
  it("one entry per source read well, titled with its name and origin", () => {
    const e = knowledgeEntries({
      url: "https://www.empresa-ficticia.example/precios",
      site: "texto de la web",
      docs: [{ name: "plan.pdf", text: "texto del plan" }],
      pasted: "mis notas",
    });
    expect(e.map((x) => x.title)).toEqual([
      "Leído en la puesta en marcha · Web · empresa-ficticia.example",
      "Leído en la puesta en marcha · plan.pdf",
      "Leído en la puesta en marcha · Texto pegado",
    ]);
    expect(e[0]!.body).toContain("Origen: https://www.empresa-ficticia.example/precios");
    expect(e[1]!.body).toContain("texto del plan");
  });

  it("a source that failed (no text) leaves no entry", () => {
    expect(
      knowledgeEntries({
        url: "empresa.example",
        site: "",
        docs: [{ name: "x.pdf", text: " " }],
        pasted: "",
      }),
    ).toEqual([]);
  });

  it("two documents with the same name give one entry, and a long text is cut and says so", () => {
    const e = knowledgeEntries({
      url: "",
      site: "",
      docs: [
        { name: "a.pdf", text: "x".repeat(KNOWLEDGE_BODY_MAX + 10) },
        { name: "a.pdf", text: "otro" },
      ],
      pasted: "",
    });
    expect(e).toHaveLength(1);
    expect(e[0]!.body).toContain("Texto recortado");
    expect(e[0]!.body.length).toBeLessThan(KNOWLEDGE_BODY_MAX + 200);
  });
});

type Row = { id: string; updated_by: string | null; title: string };

function fakeDb(rows: Row[]) {
  const inserts: Record<string, unknown>[] = [];
  const updates: { patch: Record<string, unknown>; filters: Record<string, unknown> }[] = [];
  const db = {
    from: () => ({
      select: () => {
        const f: Record<string, unknown> = {};
        const q = {
          eq: (k: string, v: unknown) => ((f[k] = v), q),
          then: (r: (x: unknown) => void) =>
            r({ data: rows.filter((x) => x.title === f.title), error: null }),
        };
        return q;
      },
      insert: async (row: Record<string, unknown>) => (inserts.push(row), { error: null }),
      update: (patch: Record<string, unknown>) => {
        const filters: Record<string, unknown> = {};
        updates.push({ patch, filters });
        const q = {
          eq: (k: string, v: unknown) => ((filters[k] = v), q),
          is: (k: string, v: unknown) => ((filters[k] = v), q),
          then: (r: (x: unknown) => void) => r({ error: null }),
        };
        return q;
      },
    }),
  };
  // A recording fake implements only the query operations the writer uses.
  return { db: db as unknown as Db, inserts, updates };
}
const who = { orgId: "org-a", userId: "user-a" };
const entry = { title: "Leído en la puesta en marcha · plan.pdf", body: "nuevo" };

describe("saveKnowledge", () => {
  it("inserts with explicit company and author, section company, scope team, never binding", async () => {
    const f = fakeDb([]);
    await saveKnowledge(f.db, who, [entry]);
    expect(f.inserts).toEqual([
      {
        org_id: "org-a",
        created_by: "user-a",
        section: "company",
        scope: "team",
        title: entry.title,
        body: "nuevo",
      },
    ]);
  });

  it("D8: a re-read updates the entry nobody edited instead of duplicating it", async () => {
    const f = fakeDb([{ id: "d1", updated_by: null, title: entry.title }]);
    await saveKnowledge(f.db, who, [entry]);
    expect(f.inserts).toEqual([]);
    expect(f.updates).toHaveLength(1);
    expect(f.updates[0]!.patch).toEqual({ body: "nuevo" });
    // The condition travels with the write: an edit between the read and the write is not overwritten.
    expect(f.updates[0]!.filters).toEqual({ org_id: "org-a", id: "d1", updated_by: null });
  });

  it("D21: an entry a person edited is never written over, and nothing is duplicated", async () => {
    const f = fakeDb([{ id: "d1", updated_by: "user-b", title: entry.title }]);
    await saveKnowledge(f.db, who, [entry]);
    expect(f.inserts).toEqual([]);
    expect(f.updates).toEqual([]);
  });
});
