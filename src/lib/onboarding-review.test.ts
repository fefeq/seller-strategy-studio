// specs/onboarding-v2 · blocks, findings per block, source states and what a point still needs.
import { describe, expect, it } from "vitest";
import { BLOCKS, blockOf, blockOrder, mergeBlock, proposalFindings } from "@/lib/onboarding";
import { sourceStates, sourcesLine } from "@/lib/onboarding-source-states";
import type { SetupProposal } from "@/lib/setup-extraction";

const proposal: SetupProposal = {
  summary: "s",
  currency: "USD",
  quarter_quota: 30000,
  positioning: { category: "CRM", one_liner: "Agenda para talleres" },
  segments: [
    {
      name: "SMB",
      notes: "Talleres de barrio",
      acv_min: 1000,
      acv_max: 4000,
      motion: "plg",
      win_rate_target: null,
      ae_quota: null,
    },
  ],
  icps: [
    {
      name: "Talleres",
      industries: "Automoción",
      company_size: "1-10",
      geography: null,
      why_fit: "Agenda en papel",
      anti_icp: null,
    },
  ],
  pillars: [{ title: "Menos huecos", pain: "Citas perdidas", message: null, proof: null }],
  target_accounts: [],
  products: [
    {
      name: "Plan Pro",
      description: "Agenda y avisos",
      price: 49,
      billing: "monthly",
      source: null,
    },
  ],
  questions: [],
  basis: [{ block: "segments", level: "inferred", source: "Web · precios" }],
};

describe("blocks", () => {
  it("Productos is a block, last in every archetype, after «Empresa y moneda» first", () => {
    expect(BLOCKS.at(-1)).toMatchObject({ id: "products", label: "Productos" });
    for (const a of ["A", "B", "C", "D", "E", null] as const) {
      const o = blockOrder(a);
      expect(o[0]).toBe("company");
      expect(o.at(-1)).toBe("products");
      expect(o).toHaveLength(7);
    }
    expect(blockOf({ group: "Productos" })).toBe("products");
    expect(mergeBlock(proposal, { ...proposal, products: [] }, "products").products).toEqual([]);
  });
});

describe("CA2: findings inside their block, each saying something and its source", () => {
  const found = proposalFindings(proposal, "EUR");
  const of = (b: string) => found.filter((f) => f.block === b);

  it("gives every block its own summaries, not just a title", () => {
    expect(of("segments")).toEqual([
      { block: "segments", text: "SMB: Talleres de barrio", source: "Web · precios" },
    ]);
    expect(of("icp")[0]!.text).toBe("Talleres: Automoción · 1-10 · Agenda en papel");
    expect(of("messages")[0]!.text).toBe("Menos huecos: Citas perdidas");
    expect(of("products")[0]!.text).toBe("Plan Pro: Agenda y avisos");
    expect(of("positioning")[0]!.text).toBe("Categoría: CRM. Agenda para talleres");
  });

  it("without a source the finding carries none (the screen says «Sin fuente atribuida»)", () => {
    expect(of("icp")[0]!.source).toBeNull();
    expect(of("products")[0]!.source).toBeNull();
  });

  it("CA4: the goal shows the currency the proposal gives, else the company's", () => {
    expect(of("goals")[0]!.text).toMatch(/30\.000\sUS\$/);
    expect(
      proposalFindings({ ...proposal, currency: null }, "EUR").find((f) => f.block === "goals")!
        .text,
    ).toMatch(/30\.000\s€/);
  });
});

describe("CA1 / E1 / E6: the state of each source", () => {
  const sources = [
    "Web · https://a.example",
    "plan.pdf",
    "precios-2026.pdf",
    "Texto pegado",
    "Tus respuestas",
  ];
  const statuses = [
    { name: "plan.pdf", kind: "storage" as const, state: "full" as const, read: 10, total: 10 },
    {
      name: "precios-2026.pdf",
      kind: "storage" as const,
      state: "unread" as const,
      read: 0,
      total: 0,
    },
  ];
  const f = (text: string) => ({ at: "2026-12-11T00:00:00Z", text, source: null });

  it("while reading says leyendo, leída or no pude leerla; the answers are not a source", () => {
    const s = sourceStates(sources, [f("Leída tu web (3 mil caracteres)")], [], false);
    expect(s.map((x) => [x.name, x.state])).toEqual([
      ["Web · https://a.example", "read"],
      ["plan.pdf", "reading"],
      ["precios-2026.pdf", "reading"],
      ["Texto pegado", "reading"],
    ]);
  });

  it("when done counts what was read and names what failed", () => {
    const s = sourceStates(sources, [], statuses, true);
    expect(sourcesLine(s)).toBe("Leí 3 de 4 fuentes. No pude leer precios-2026.pdf.");
    const web = sourceStates(sources, [f("Sin acceso a la web: caída")], statuses, true);
    expect(sourcesLine(web)).toBe(
      "Leí 2 de 4 fuentes. No pude leer Web · https://a.example, precios-2026.pdf.",
    );
  });

  it("with no sources there is no line", () => {
    expect(sourcesLine([])).toBeNull();
  });
});
