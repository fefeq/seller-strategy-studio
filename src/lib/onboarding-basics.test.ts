// specs/onboarding-v3 D1–D3, CA1–CA3: the three core questions, the declared maturity and how the answers feed the flow.
import { describe, expect, it } from "vitest";
import {
  basicsComplete,
  basicsNotes,
  basicsMeta,
  CORE_QUESTIONS,
  firstUnanswered,
  previousView,
  EMPTY_BASICS,
  lineNameFromBasics,
  maturityView,
  mergePrefill,
  missingAnswers,
  parseBasics,
  parsePrefill,
  proposalFromBasics,
  isBasicsView,
  summaryLede,
  viewAllowed,
  webDomain,
  type Basics,
} from "./onboarding-basics";

const postin: Basics = {
  maturity: "sensing",
  sells: "Un software para programar publicaciones en LinkedIn. Planes desde 9 € al mes",
  buyer: "Consultores y agencias de marketing de España",
  how: "Prueba gratis en la web; demo para agencias",
};

describe("core questions (D2, CA1)", () => {
  it("are exactly what, to whom and how, in that order, each with an example and a one-line explanation", () => {
    expect(CORE_QUESTIONS.map((q) => q.prompt)).toEqual([
      "¿Qué vendes?",
      "¿A quién se lo vendes?",
      "¿Cómo lo vendes hoy?",
    ]);
    for (const q of CORE_QUESTIONS) {
      expect(q.example.length).toBeGreaterThan(10);
      expect(q.explain).not.toContain("\n");
    }
  });
  it("complete only with the three answers; missing ones keep their order", () => {
    expect(basicsComplete(EMPTY_BASICS)).toBe(false);
    expect(missingAnswers({ ...EMPTY_BASICS, buyer: "Agencias" })).toEqual(["sells", "how"]);
    expect(basicsComplete(postin)).toBe(true);
    // the maturity is asked but never blocks
    expect(basicsComplete({ ...postin, maturity: null })).toBe(true);
  });
});

describe("maturity (D3, CA3)", () => {
  it("«Empiezo» explains every question; «Documentado» is offered its material first; the rest only changes tone", () => {
    expect(maturityView("starting")).toMatchObject({ explain: true, docsFirst: false });
    expect(maturityView("sensing")).toMatchObject({ explain: false, docsFirst: false });
    expect(maturityView("documented")).toMatchObject({ explain: false, docsFirst: true });
    for (const m of ["starting", "sensing", "documented", null] as const)
      expect(maturityView(m).example).toBe(true);
  });
});

describe("parseBasics", () => {
  it("reads a stored row and survives anything malformed", () => {
    expect(parseBasics({ ...postin, prefilled: true })).toEqual({ ...postin, prefilled: true });
    expect(parseBasics(null)).toEqual(EMPTY_BASICS);
    expect(parseBasics([] as never)).toEqual(EMPTY_BASICS);
    expect(parseBasics({ maturity: "experto", sells: 3 } as never)).toEqual(EMPTY_BASICS);
  });
});

describe("the answers feed the flow", () => {
  it("become the reading's notes only when complete", () => {
    expect(basicsNotes(EMPTY_BASICS)).toBe("");
    const n = basicsNotes(postin);
    expect(n.startsWith("--- Tus respuestas ---")).toBe(true);
    expect(n).toContain("A quién se lo vendo: Consultores y agencias de marketing de España");
  });
  it("without a reading they become an ICP and positioning to approve, with nothing invented", () => {
    const p = proposalFromBasics(postin)!;
    expect(p.icps).toHaveLength(1);
    expect(p.icps[0]!.name).toBe("Consultores y agencias de marketing de España");
    expect(p.segments).toEqual([]);
    expect(p.target_accounts).toEqual([]);
    expect(p.quarter_quota).toBeNull();
    expect(p.positioning.best_customers).toBe(postin.buyer);
    expect(p.basis).toContainEqual({ block: "icp", level: "confirmed", source: "Tus respuestas" });
    expect(proposalFromBasics(EMPTY_BASICS)).toBeNull();
  });
  it("suggest the first line's name from what the person sells", () => {
    expect(lineNameFromBasics(postin)).toBe("Un software para programar publicaciones en LinkedIn");
    expect(lineNameFromBasics(EMPTY_BASICS)).toBe("");
  });
});

describe("AI prefill (CA2)", () => {
  it("reads the model's JSON and never invents what is missing", () => {
    expect(parsePrefill('{"sells":"Software","buyer":"","how":"Demo"}')).toEqual({
      sells: "Software",
      buyer: "",
      how: "Demo",
    });
    expect(() => parsePrefill("no json")).toThrow(/Escríbelas tú/);
  });
  it("never overwrites what the person wrote and marks the answers as prefilled", () => {
    const mine = { ...EMPTY_BASICS, buyer: "Agencias" };
    const r = mergePrefill(mine, { sells: "Software", buyer: "Pymes", how: "" });
    expect(r).toEqual({ ...mine, sells: "Software", prefilled: true });
    expect(mergePrefill(postin, { sells: "x", buyer: "y", how: "z" })).toEqual(postin);
  });
});

// specs/ui-amigable capa 5 (P20, CA5, E-5.5): one question at a time; the screen to open is derived from `basics`.
describe("firstUnanswered and the P20 order (specs/ui-amigable CA5)", () => {
  it("starts with the maturity, then the first core answer missing, then the summary", () => {
    expect(firstUnanswered(EMPTY_BASICS)).toBe("maturity");
    expect(firstUnanswered({ ...EMPTY_BASICS, sells: "Software de agenda" })).toBe("maturity");
    expect(firstUnanswered({ ...EMPTY_BASICS, maturity: "sensing" })).toBe("sells");
    expect(
      firstUnanswered({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" }),
    ).toBe("buyer");
    expect(
      firstUnanswered({ ...EMPTY_BASICS, maturity: "starting", sells: "Nómina", how: "Demo" }),
    ).toBe("buyer");
    expect(firstUnanswered(postin)).toBe("summary");
  });
  it("an answer shorter than three letters is not answered (same rule as basicsComplete)", () => {
    expect(firstUnanswered({ ...postin, buyer: "  ab " })).toBe("buyer");
  });
  it("Atrás goes to the screen before; the maturity is the first and has none", () => {
    expect(previousView("maturity")).toBeNull();
    expect(previousView("sells")).toBe("maturity");
    expect(previousView("buyer")).toBe("sells");
    expect(previousView("how")).toBe("buyer");
    expect(previousView("summary")).toBe("how");
  });
  it("the meta line counts the three core questions: «Lo básico · pregunta N de 3»", () => {
    expect(basicsMeta("maturity")).toBe("Lo básico · para empezar");
    expect(basicsMeta("sells")).toBe("Lo básico · pregunta 1 de 3");
    expect(basicsMeta("buyer")).toBe("Lo básico · pregunta 2 de 3");
    expect(basicsMeta("how")).toBe("Lo básico · pregunta 3 de 3");
    expect(basicsMeta("summary")).toBe("Lo básico · tus respuestas");
  });
  it("is pure: it never changes the answers it reads", () => {
    const b = { ...postin };
    firstUnanswered(b);
    expect(b).toEqual(postin);
  });
});

describe("capa 5 fixes: URL screen, one automatic reading, the real source (R2, R6, V5)", () => {
  it("R6: only the five screens are valid in the URL, and none past the first unanswered one", () => {
    expect(isBasicsView("buyer")).toBe(true);
    expect(isBasicsView("depth")).toBe(false);
    expect(isBasicsView(undefined)).toBe(false);
    const half: Basics = { ...postin, buyer: "", how: "" };
    expect(viewAllowed("sells", half)).toBe(true);
    expect(viewAllowed("buyer", half)).toBe(true);
    expect(viewAllowed("how", half)).toBe(false);
    expect(viewAllowed("summary", half)).toBe(false);
    expect(viewAllowed("summary", postin)).toBe(true);
    expect(viewAllowed("sells", { ...EMPTY_BASICS })).toBe(false);
  });

  it("R2: the automatic-reading mark and the prefill source survive a round trip; junk is dropped", () => {
    const saved = parseBasics({
      ...postin,
      autoRead: true,
      prefilled: true,
      prefilledFrom: "demo-web.example",
    });
    expect(saved.autoRead).toBe(true);
    expect(saved.prefilledFrom).toBe("demo-web.example");
    const junk = parseBasics({ ...postin, autoRead: "yes", prefilledFrom: 42 });
    expect(junk).not.toHaveProperty("autoRead");
    expect(junk).not.toHaveProperty("prefilledFrom");
  });

  it("V5: the summary names the domain read or «tu material»; without a prefill it asks to review", () => {
    const empty = { ...EMPTY_BASICS, maturity: "sensing" as const };
    const fromWeb = mergePrefill(
      empty,
      { sells: "Software", buyer: "Pymes", how: "Demo" },
      "demo-web.example",
    );
    expect(summaryLede(fromWeb)).toBe(
      "Las leímos de demo-web.example. Cambia lo que no esté bien.",
    );
    const fromText = mergePrefill(
      empty,
      { sells: "Software", buyer: "Pymes", how: "Demo" },
      "material",
    );
    expect(summaryLede(fromText)).toBe("Las leímos de tu material. Cambia lo que no esté bien.");
    expect(summaryLede(postin)).toBe("Revisa tus respuestas. Puedes cambiar cualquiera.");
    expect(webDomain(" https://demo-web.example/ ")).toBe("demo-web.example");
  });
});
