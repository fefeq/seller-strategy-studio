// specs/uat-fede-1 F-011: «Completar con IA» opens with what the company already gave in the Puesta en marcha — its
// web and the text of the sources read well (kept in Conocimiento) — instead of empty. A fictitious company.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  website: "https://ficticia.example" as string | null,
  tables: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      user: { id: "user-a" },
      currentOrg: { org_id: "org-a", website: state.website },
      roles: ["owner"],
    },
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        like: () => q,
        order: () => q,
        maybeSingle: () => q,
        then: (resolve: (r: unknown) => void) =>
          resolve({ data: state.tables[table] ?? null, error: null }),
      };
      return q;
    },
  },
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/components/drive", () => ({ DriveSetupButton: () => null }));
vi.mock("@/lib/agent.functions", () => ({
  applySetupItems: vi.fn(),
  extractSetup: vi.fn(),
  undoSetupItems: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { AiFill } from "./ai-fill";

const draw = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AiFill proposal={null} setProposal={() => {}} onWizard={() => {}} />
    </QueryClientProvider>,
  );
const url = () => screen.getByPlaceholderText("https://tuempresa.com") as HTMLInputElement;
const text = () => screen.getByLabelText("O pega lo que tengas") as HTMLTextAreaElement;

beforeEach(() => {
  state.website = "https://ficticia.example";
  state.tables = {
    onboarding_sessions: { sources: ["Web · https://ficticia.example", "tarifas.pdf"] },
    knowledge_docs: [
      {
        title: "Leído en la puesta en marcha · Web · ficticia.example",
        body: "Origen: https://ficticia.example\n\nAgenda online para clínicas ficticias.",
      },
      {
        title: "Leído en la puesta en marcha · tarifas.pdf",
        body: "Origen: Documento tarifas.pdf\n\nPlan Básico y Plan Equipo.",
      },
    ],
  };
});
afterEach(cleanup);

describe("F-011: Completar con IA starts from what the Puesta en marcha already has", () => {
  it("prefills the company web and the sources already read, and says where they come from", async () => {
    draw();
    await waitFor(() => expect(url().value).toBe("https://ficticia.example"));
    await waitFor(() => expect(text().value).toContain("Plan Básico y Plan Equipo."));
    expect(text().value).toContain("--- tarifas.pdf ---");
    // The web is already in its field: its text is not pasted twice, and the «Origen» line is not repeated.
    expect(text().value).not.toContain("Agenda online para clínicas ficticias.");
    expect(text().value).not.toContain("Origen:");
    expect(screen.getByText(/Ya leí en la Puesta en marcha: tarifas\.pdf/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Proponer mi estrategia" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it("without a company web, the web given in the Puesta en marcha is used", async () => {
    state.website = null;
    draw();
    await waitFor(() => expect(url().value).toBe("https://ficticia.example"));
  });

  it("never overwrites what the person already typed", async () => {
    state.tables = {};
    draw();
    fireEvent.change(url(), { target: { value: "https://otra.example" } });
    state.tables.onboarding_sessions = { sources: ["Web · https://ficticia.example"] };
    await new Promise((r) => setTimeout(r, 20));
    expect(url().value).toBe("https://otra.example");
  });

  it("with nothing given before, it opens empty as today", async () => {
    state.website = null;
    state.tables = {};
    draw();
    await new Promise((r) => setTimeout(r, 20));
    expect(url().value).toBe("");
    expect(text().value).toBe("");
  });
});
