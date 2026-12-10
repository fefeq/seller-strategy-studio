// @vitest-environment jsdom
// Inicio, «Lo que hice solo» (G-005, CA5): measured spend per currency, estimates apart as «aprox.», every row
// since yesterday. Fictional data, no network.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  usage: [] as Record<string, unknown>[],
  fail: false,
}));
// Like the real client: only the selected columns come back, and never more than 1000 rows.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      let columns: string[] = [];
      let from = 0;
      let to = 999;
      const q: Record<string, unknown> = {};
      for (const m of ["eq", "gte", "lte", "order", "limit"]) q[m] = () => q;
      q.select = (list: string) => {
        columns = list.split(",");
        return q;
      };
      q.range = (a: number, b: number) => {
        from = a;
        to = b;
        return q;
      };
      q.then = (resolve: (v: unknown) => unknown) => {
        if (table !== "integration_usage") return resolve({ data: [], count: 0, error: null });
        if (h.fail) return resolve({ data: null, error: { message: "no" } });
        const data = h.usage
          .slice(from, Math.min(to + 1, from + 1000))
          .map((r) => Object.fromEntries(columns.map((c) => [c, r[c]])));
        return resolve({ data, error: null });
      };
      return q;
    },
  },
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: [] } }),
  useCurrency: () => ({ currency: "EUR" }),
}));
vi.mock("@/components/stage-settings", () => ({ useStages: () => ({ stages: [] }) }));
vi.mock("@/components/background", () => ({ JobProgress: () => null, useJob: () => ({}) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

import { Briefing } from "./briefing";

const row = (cost: number | null, cost_kind: string, currency = "EUR") => ({
  trigger: "automatic",
  need: null,
  cost,
  cost_kind,
  currency,
  created_at: new Date().toISOString(),
});
const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Briefing />
    </QueryClientProvider>,
  );

beforeEach(() => {
  h.usage = [];
  h.fail = false;
});
afterEach(cleanup);

describe("automatic spend on Inicio", () => {
  it("says what was measured in each currency and estimates apart", async () => {
    h.usage = [
      row(0.1, "measured"),
      row(0.3, "measured", "USD"),
      row(0.2, "estimate"),
      row(null, "unknown"),
    ];
    show();
    expect(
      await screen.findByText(
        /Gasto automático en servicios: 0,10\s€ \+ 0,30\sUS\$ · aprox\. 0,20\s€\./,
      ),
    ).toBeTruthy();
  });

  it("adds every row since yesterday, also past 1000", async () => {
    h.usage = Array.from({ length: 1500 }, () => row(0.01, "measured"));
    show();
    expect(await screen.findByText(/Gasto automático en servicios: 15\s€\./)).toBeTruthy();
  });

  it("a spend that cannot be read leaves the rest of Inicio working", async () => {
    h.fail = true;
    show();
    expect(await screen.findByText(/Nada nuevo desde ayer/)).toBeTruthy();
  });
});
