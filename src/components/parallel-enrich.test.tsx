// specs/ui-amigable D19: «Completar cuentas» lists every account that «Sin completar N» counts (it used to read only
// the 300 newest), says so when the read was cut, and never shows «0 sin completar» over a failed read. Fictional data.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  error: null as null | { message: string },
  truncated: false,
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (): object => {
    let from = 0;
    let to = Infinity;
    const p: object = new Proxy(
      {},
      {
        get: (_t, k) => {
          if (k === "range")
            return (a: number, b: number) => {
              from = a;
              to = b;
              return p;
            };
          if (k === "then")
            return (f: (v: unknown) => unknown, r?: (e: unknown) => unknown) =>
              Promise.resolve(
                h.error
                  ? { data: null, error: h.error }
                  : // The server answers at most 1000 rows per request.
                    { data: h.rows.slice(from, Math.min(to + 1, from + 1000)), error: null },
              ).then(f, r);
          return () => p;
        },
      },
    );
    return p;
  };
  return { supabase: { from: () => chain(), auth: {} } };
});
vi.mock("@/lib/fetch-all", async (original) => {
  const real = await original<typeof import("@/lib/fetch-all")>();
  return {
    ...real,
    fetchAll: async (...args: Parameters<typeof real.fetchAll>) => {
      const r = await real.fetchAll(...args);
      return h.truncated ? { ...r, truncated: true } : r;
    },
  };
});
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/parallel.functions", () => ({
  checkRunFn: vi.fn(),
  enrichTableFn: vi.fn(),
  startIcpListFn: vi.fn(),
  startReportFn: vi.fn(),
}));
vi.mock("@/components/drive", () => ({ SaveToDriveButton: () => null }));
vi.mock("@/components/entity-combobox", () => ({ useAccountOptions: () => [] }));
vi.mock("@/hooks/setup-invalidation", () => ({ invalidateSetup: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { EnrichTableButton } from "@/components/parallel";

const account = (n: number, complete: boolean) => ({
  id: `a${n}`,
  name: `Cuenta ${n}`,
  domain: null,
  industry: complete ? "Software" : null,
  size: complete ? "11–50 empleados" : null,
  country: complete ? "UY" : null,
  notes: null,
});
const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EnrichTableButton open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  h.rows = [];
  h.error = null;
  h.truncated = false;
});
afterEach(cleanup);

describe("Completar cuentas lists what the pill «Sin completar» counts", () => {
  it("reads past the 1000-row page: all 1100 incomplete accounts are counted and listed, incomplete first", async () => {
    // 2 complete ones first (the newest), then 1100 incomplete: more than one page and more than the old cap of 300.
    h.rows = [
      account(1, true),
      account(2, true),
      ...Array.from({ length: 1100 }, (_, i) => account(i + 3, false)),
    ];
    show();
    expect(await screen.findByText(/1100 con datos sin completar/)).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(1102);
    expect(items[0]!.textContent).toContain("Cuenta 3");
    expect(items[items.length - 1]!.textContent).toContain("completa");
    // The spend still goes by the 25 limit and the default selection is the first 10 incomplete.
    expect(screen.getByRole("button", { name: "Completar 10" })).toBeTruthy();
  }, 30_000);

  it("says when the list was cut at the ceiling", async () => {
    h.rows = [account(1, false)];
    h.truncated = true;
    show();
    const notice = await screen.findByText(/Leímos las primeras 20\.000 cuentas/);
    expect(notice.getAttribute("role")).toBe("status");
  });

  it("a failed read says so and offers to retry instead of «0 sin completar»", async () => {
    h.error = { message: "boom" };
    show();
    expect(await screen.findByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(screen.queryByText(/sin completar/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Completar \d/ })).toBeNull();
  });
});
