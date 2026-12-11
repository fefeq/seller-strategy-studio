// specs/uat-fede-1 F-011: «Completar con IA» opens with what the company already gave in the Puesta en marcha — its
// web and the text of the sources read well (kept in Conocimiento) — instead of empty. A fictitious company.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  website: "https://ficticia.example" as string | null,
  tables: {} as Record<string, unknown>,
  filters: [] as [string, string, unknown][],
  limits: [] as [string, number][],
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
        eq: (k: string, v: unknown) => (state.filters.push([table, k, v]), q),
        like: () => q,
        limit: (n: number) => (state.limits.push([table, n]), q),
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

let client = new QueryClient();
const draw = () =>
  render(
    <QueryClientProvider client={(client = new QueryClient())}>
      <AiFill proposal={null} setProposal={() => {}} onWizard={() => {}} />
    </QueryClientProvider>,
  );
const url = () => screen.getByPlaceholderText("https://tuempresa.com") as HTMLInputElement;
const text = () => screen.getByLabelText("O pega lo que tengas") as HTMLTextAreaElement;

// Lets the query resolve and React apply what it brings, without a fixed wait.
const flush = () => waitFor(() => Promise.resolve());
const settle = async () => {
  for (let i = 0; i < 5; i++) await flush();
};

beforeEach(() => {
  state.filters = [];
  state.limits = [];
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
    await settle();
    expect(url().value).toBe("https://otra.example");
  });

  it("reads Conocimiento of the active company explicitly and with a limit, not only by RLS", async () => {
    draw();
    await waitFor(() => expect(text().value).toContain("Plan Básico"));
    expect(state.filters).toContainEqual(["knowledge_docs", "org_id", "org-a"]);
    expect(state.limits.find(([t]) => t === "knowledge_docs")?.[1]).toBeGreaterThan(0);
  });

  it("a web that arrives after the sources is still prefilled", async () => {
    state.website = null;
    state.tables.onboarding_sessions = { sources: ["tarifas.pdf"] };
    const view = draw();
    await waitFor(() => expect(text().value).toContain("Plan Básico"));
    expect(url().value).toBe("");
    state.website = "https://ficticia.example";
    view.rerender(
      <QueryClientProvider client={client}>
        <AiFill proposal={null} setProposal={() => {}} onWizard={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(url().value).toBe("https://ficticia.example"));
  });

  it("with nothing given before, it opens empty as today", async () => {
    state.website = null;
    state.tables = {};
    draw();
    await settle();
    expect(url().value).toBe("");
    expect(text().value).toBe("");
  });
});
