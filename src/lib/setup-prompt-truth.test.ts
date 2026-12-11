// specs/uat-fede-1 F-009 · CA2: the setup prompt forbids what the AI must not invent, and both the reading and «Rehacer
// con IA» send it. The AI is replaced by a recorder; nothing is called.
import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ prompts: [] as string[] }));
vi.mock("@/lib/ai-gateway", () => ({
  ask: vi.fn(async (prompt: string) => {
    calls.prompts.push(prompt);
    return JSON.stringify({ summary: "s", positioning: {}, segments: [], icps: [], pillars: [] });
  }),
}));

import {
  SETUP_PROMPT,
  TRUTH_RULES,
  extractSetupCore,
  redoBlockCore,
} from "@/lib/setup-extract.server";
import type { SetupProposal } from "@/lib/setup-extraction";

const ctx = {
  db: {} as never,
  orgId: "org-a",
  userId: "user-a",
  orgName: "Clínicas Ficticias",
  currency: "EUR",
};

describe("F-009 (a): the prompt forbids invented claims", () => {
  it("forbids figures, superlatives and capabilities not in the sources, and marks hypotheses", () => {
    expect(TRUTH_RULES).toMatch(/ninguna cifra que no aparezca tal cual en las fuentes/);
    expect(TRUTH_RULES).toMatch(/«el doble»/);
    expect(TRUTH_RULES).toMatch(/«el primero»/);
    expect(TRUTH_RULES).toMatch(/«el único»/);
    expect(TRUTH_RULES).toMatch(/ninguna capacidad, función, tecnología/);
    expect(TRUTH_RULES).toMatch(/« \(hipótesis\)»/);
    // Ronda 2: the derived figures this prompt asks for are allowed, explained in notes or summary.
    expect(TRUTH_RULES).toMatch(/ACV = precio × 12, cuota trimestral = objetivo anual \/ 4/);
    expect(TRUTH_RULES).toMatch(/explicas en notes o summary/);
    expect(SETUP_PROMPT).toContain(TRUTH_RULES);
  });

  it("F-009 (b): asks for one field per idea, never «Mejores clientes» and «Diferenciación» beside their pair", () => {
    expect(SETUP_PROMPT).toMatch(/deja best_customers y differentiation en null/);
    expect(SETUP_PROMPT).not.toMatch(/rellena también los cinco campos de Dunford/);
  });

  it("the hypothesis mark goes only in the free texts, never in the fragments of the sentence", () => {
    const rule4 = TRUTH_RULES.slice(TRUTH_RULES.indexOf("(4)"));
    const free = rule4.slice(0, rule4.indexOf("los fragmentos"));
    const fragments = rule4.slice(rule4.indexOf("los fragmentos"));
    for (const k of ["one_liner", "short_pitch", "elevator_pitch", "tagline"])
      expect(free).toContain(k);
    for (const k of ["target_customer", "need", "category", "key_benefit", "differentiator"]) {
      expect(free).not.toContain(k);
      expect(fragments).toContain(k);
    }
    expect(fragments).toMatch(/nunca llevan ese marcador/);
    expect(fragments).toMatch(/basis/);
  });

  it("the reading and «Rehacer con IA» both send the rules", async () => {
    await extractSetupCore(ctx, { url: "", site: "", text: "Agenda online ficticia" });
    await redoBlockCore(ctx, { summary: "s" } as SetupProposal, "positioning", "más corto");
    expect(calls.prompts).toHaveLength(2);
    for (const p of calls.prompts) expect(p).toContain(TRUTH_RULES);
  });
});
