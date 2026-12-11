// specs/onboarding-v2 CA7, CA8 · T16, T19: «El pipeline que necesitas» shows its account, says «sin dato» instead of
// a made-up figure, offers one main and one secondary action, and writes nothing. A fictitious company.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatMoney } from "@/lib/money";

const state = vi.hoisted(() => ({ tables: {} as Record<string, unknown[]> }));

vi.mock("@/integrations/supabase/client", () => ({
  // Only reads are implemented: a write from this step would throw.
  supabase: {
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        then: (resolve: (r: unknown) => void) =>
          resolve({ data: state.tables[table] ?? [], error: null }),
      };
      return q;
    },
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "user-a" }, currentOrg: { org_id: "org-a" } } }),
  useCurrency: () => ({ money: (n: number) => formatMoney(n, "EUR"), currency: "EUR" }),
}));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: undefined }) }));
vi.mock("@/components/orchestrator/icp-companies", () => ({
  IcpCompaniesButton: ({ label }: { label: string }) => <button>{label}</button>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

import { PipelineStep } from "./pipeline";

afterEach(cleanup);

function show(quota: number | null, segments: [string, number | null][]) {
  state.tables = {
    quotas: quota == null ? [] : [{ amount: quota }],
    segments: segments.map(([name, win_rate_target]) => ({
      name,
      win_rate_target,
      priority: null,
    })),
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PipelineStep
        diagnosis={null}
        frame={(title, children) => (
          <>
            <h1>{title}</h1>
            {children}
          </>
        )}
      />
    </QueryClientProvider>,
  );
}

const eur = (n: number) => formatMoney(n, "EUR");
const heading = async () => {
  await screen.findByText(/^Cuota del trimestre/);
  return screen.getByRole("heading").textContent;
};

describe("PipelineStep", () => {
  it("T16: one segment, the figure with its account and its two actions", async () => {
    show(100000, [["Pymes", 25]]);
    expect(await heading()).toBe(`Necesitas ${eur(400000)} de pipeline este trimestre`);
    expect(screen.getByRole("listitem", { name: /^Pymes:/ }).getAttribute("aria-label")).toBe(
      `Pymes: ${eur(100000)} dividido por 25 % igual a ${eur(400000)}`,
    );
    expect(screen.getByRole("button", { name: "Buscar empresas por ICP ahora" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("link", { name: /^Completar tu/ })).toBeNull();
  });

  it("T19a: without quota it is «sin dato» and the main action is completing it", async () => {
    show(null, [["Pymes", 25]]);
    expect(await heading()).toBe("Pipeline necesario: sin dato");
    expect(screen.getByRole("link", { name: "Completar tu cuota" })).toHaveAttribute(
      "href",
      "/onboarding/completar",
    );
    expect(screen.getByRole("link", { name: "Ir a Inicio" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.body.textContent).not.toContain(eur(0));
  });

  it("T19b: a segment without win rate says so and the other one calculates", async () => {
    show(100000, [
      ["Pymes", 25],
      ["Grandes", null],
    ]);
    expect(await heading()).toBe(`Necesitas ${eur(400000)} de pipeline este trimestre`);
    expect(screen.getByText("sin dato · falta su win rate")).toBeTruthy();
  });
});
