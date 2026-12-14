// specs/tanda-feedback-fede CA7 (F-019): a margin or payback without data says what to load, with a link. Fictional
// data, fake database and router, no network.
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ lines: [] as Record<string, unknown>[] }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.order = () => q;
      q.eq = () => q;
      q.then = (r: (v: unknown) => unknown) =>
        Promise.resolve({ data: table === "deal_lines" ? h.lines : [], error: null }).then(r);
      return q;
    },
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { roles: ["owner"] } }),
  useCurrency: () => ({ symbol: "€", money: (n: number) => `${n} €` }),
}));

import { DealLinesEditor } from "@/components/deal-lines";
import { MissingData } from "@/components/missing-data";

describe("MissingData", () => {
  const show = (reason: string) =>
    render(<MissingData f={{ value: null, state: "sin_dato", reason }} />);

  it("without real CAC says so and links to where the costs are loaded", () => {
    show("sin costes en 2026-Q4");
    expect(screen.getByText(/Falta el CAC real/)).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/metrics");
  });
  it("without margin links to Productos", () => {
    show("falta margen");
    expect(screen.getByText(/Carga el costo de tus productos/)).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/products");
  });
  it("is silent for a figure with a value or a reason nothing can be loaded for", () => {
    const { container } = render(<MissingData f={{ value: 3, state: "real", reason: null }} />);
    expect(container.textContent).toBe("");
    show("margen 0 % o negativo");
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("the deal's margin", () => {
  it("names the product whose cost is missing and links to Productos", async () => {
    h.lines = [
      {
        id: "1",
        product_id: "p1",
        name: "Plan Demo",
        quantity: 1,
        unit_price: 100,
        unit_cost: null,
        discount_pct: 0,
        billing: "annual",
      },
    ];
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DealLinesEditor dealId="d1" orgId="o1" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Carga el costo de Plan Demo en/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Productos" }).getAttribute("href")).toBe("/products");
  });
});
