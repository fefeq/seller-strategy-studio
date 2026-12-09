// specs/onboarding-v3 P1, P6: market sources that do not share the company's terms are dropped; the debate names only
// companies in the sources. The results are modelled on the Postin report (informe-postin.md); texts are fictitious.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  companyTerms,
  marketQuery,
  ONLY_SOURCED_NAMES,
  relevantMarketResults,
} from "./market-relevance";

const site =
  "Postin: programa tus publicaciones de LinkedIn con inteligencia artificial. Publicaciones en español para tu marca " +
  "personal. Programa publicaciones, aprueba cada publicación antes de salir. LinkedIn API oficial. Agencias: gestiona " +
  "la marca personal de tus clientes en LinkedIn. Programa, aprueba y publica.";
const notes =
  "Qué vendo: software para programar publicaciones en LinkedIn. A quién: agencias y consultores.";

const results = [
  {
    title: "Alternativas a MailerFind: buscadores de emails",
    snippet: "Encuentra emails verificados",
    url: "https://x.example/mailerfind",
  },
  {
    title: "Appinio, encuestas de mercado",
    snippet: "Paneles de consumidores en minutos",
    url: "https://appinio.example",
  },
  {
    title: "Pinterest Business",
    snippet: "Ideas e inspiración visual",
    url: "https://pinterest.example",
  },
  {
    title: "SendX alternatives",
    snippet: "Email marketing software for small business",
    url: "https://sendx.example",
  },
  {
    title: "Taplio vs Supergrow",
    snippet: "Herramientas para programar publicaciones en LinkedIn",
    url: "https://blog.example/taplio",
  },
  { title: "Postin opiniones", snippet: "Reseñas", url: "https://reviews.example/postin" },
  {
    title: "Metricool",
    snippet: "Programa publicaciones en redes y mide tu marca personal",
    url: "https://metricool.example",
  },
];

describe("market relevance (P1)", () => {
  const t = companyTerms({ brand: "postin", site, notes });

  it("reads the company's own words, without stopwords or the brand", () => {
    expect(t.brand).toBe("postin");
    expect(t.terms).toEqual(
      expect.arrayContaining(["publicaciones", "linkedin", "programa", "marca", "personal"]),
    );
    expect(t.terms).not.toContain("postin");
    expect(t.terms).not.toContain("para");
  });

  it("drops the irrelevant sources of the Postin report and keeps the real alternatives", () => {
    const r = relevantMarketResults(results, t);
    expect(r.kept.map((x) => x.title)).toEqual([
      "Taplio vs Supergrow",
      "Postin opiniones",
      "Metricool",
    ]);
    expect(r.dropped).toBe(4);
  });

  it("a single shared word is not enough; nothing known keeps nothing but the brand", () => {
    expect(relevantMarketResults([{ title: "LinkedIn Sales Navigator" }], t).kept).toEqual([]);
    expect(
      relevantMarketResults([{ title: "Postin" }, { title: "Otra" }], {
        brand: "postin",
        terms: [],
      }).kept,
    ).toHaveLength(1);
  });

  it("searches with the brand and what the company does", () => {
    expect(marketQuery(t).startsWith("postin ")).toBe(true);
    expect(marketQuery(t).split(" ")).toHaveLength(3);
  });
});

describe("debate names only sourced companies (P6)", () => {
  it("the rule is part of the C-Levels prompt and of the strategy extractor", () => {
    expect(ONLY_SOURCED_NAMES).toMatch(/no cites ninguna otra firma/);
    expect(readFileSync("src/lib/onboarding.server.ts", "utf8")).toContain("ONLY_SOURCED_NAMES");
    expect(readFileSync("src/lib/setup-extract.server.ts", "utf8")).toContain(
      "nombra solo empresas que aparezcan en las fuentes",
    );
  });
});
