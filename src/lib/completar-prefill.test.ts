// specs/uat-fede-1 F-011: what «Completar con IA» starts from. A fictitious company.
import { describe, expect, it } from "vitest";
import { completarPrefill } from "@/lib/completar-prefill";

const k = (name: string, body: string) => ({
  title: `Leído en la puesta en marcha · ${name}`,
  body: `Origen: x\n\n${body}`,
});

describe("completarPrefill (F-011)", () => {
  it("takes the company web first, else the web given in the Puesta en marcha", () => {
    expect(
      completarPrefill({ website: " https://a.example ", sessionSources: [], knowledge: [] }, 100)
        .url,
    ).toBe("https://a.example");
    expect(
      completarPrefill(
        { website: "", sessionSources: ["doc.pdf", "Web · https://b.example"], knowledge: [] },
        100,
      ).url,
    ).toBe("https://b.example");
    expect(completarPrefill({ website: null, sessionSources: null, knowledge: null }, 100)).toEqual(
      { url: "", read: [], text: "" },
    );
  });

  it("pastes each source read well once, without its origin line and without the web when the web has its field", () => {
    const p = completarPrefill(
      {
        website: "https://a.example",
        sessionSources: [],
        knowledge: [
          k("Web · a.example", "Texto de la web"),
          k("tarifas.pdf", "Plan Básico"),
          k("vacío.pdf", "  "),
          { title: "Otra nota del equipo", body: "No es de la lectura" },
        ],
      },
      1000,
    );
    expect(p.read).toEqual(["tarifas.pdf"]);
    expect(p.text).toBe("--- tarifas.pdf ---\nPlan Básico");
  });

  it("without a web, the web text read before is pasted; the text keeps the limit", () => {
    const p = completarPrefill(
      { website: "", sessionSources: [], knowledge: [k("Web · a.example", "Texto de la web")] },
      10,
    );
    expect(p.read).toEqual(["Web · a.example"]);
    expect(p.text).toHaveLength(10);
  });
});
