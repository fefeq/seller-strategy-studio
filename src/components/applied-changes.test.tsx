// S18 · T24 (specs/cola-unica): the 24 h undo of applied strategy changes stays in Sugerencias, outside the queue,
// and only for who may apply them (D19). Fictional data.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  roles: ["owner"],
  undo: vi.fn(),
  change: {} as Record<string, unknown>,
  suggestion: {} as Record<string, unknown>,
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) =>
                Promise.resolve({
                  data: [table === "suggestions" ? h.suggestion : h.change],
                  error: null,
                }).then(f)
            : () => chain(table),
      },
    );
  return { supabase: { from: chain } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/strategy.functions", () => ({ undoStrategyChange: h.undo }));
vi.mock("@/lib/agent.functions", () => ({ decideSuggestion: vi.fn() }));

import { AppliedChanges } from "@/components/strategy-execute";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";

const strategy = buildStrategySuggestion({
  element: "icp",
  kind: "change",
  action_type: "strategy_change",
  cause: "x",
  priority: 2,
  title: "t",
  body: "b",
  evidence: [{ table: "deals", id: "d1", label: "D" }],
  change: { table: "icp_profiles", op: "update", id: "i1", values: { industries: "Logística" } },
}).strategy;
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

beforeEach(() => {
  h.roles = ["owner"];
  h.change = {
    id: "c1",
    suggestion_id: "s1",
    element: "icp",
    op: "update",
    target_table: "icp_profiles",
    target_id: "i1",
    values: { industries: "Logística" },
    base: { industries: "Retail" },
    status: "applied",
    applied_at: ago(1),
    undo_until: ago(-23),
  };
  h.suggestion = { id: "s1", status: "approved", strategy };
});

const wrap = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AppliedChanges />
    </QueryClientProvider>,
  );

describe("applied strategy changes", () => {
  it("a leader sees what changed and undoes it", async () => {
    h.undo.mockResolvedValue({ ok: true, message: "ok" });
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "Deshacer" }));
    // specs/bucle-visible D9 (T18): human labels and the deadline on each row.
    expect(screen.getByText(/Sectores: Retail → Logística/)).toBeInTheDocument();
    expect(screen.getByText(/Puedes deshacerlo hasta el /)).toBeInTheDocument();
    await waitFor(() => expect(h.undo).toHaveBeenCalledWith({ data: { id: "c1" } }));
  });

  it("an AE sees nothing", async () => {
    h.roles = ["ae"];
    wrap();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button")).toBeNull();
  });

  // D25: a row anyone could have inserted is not offered to undo.
  it.each([
    [
      "its suggestion is not approved",
      () => (h.suggestion = { ...h.suggestion, status: "pending" }),
    ],
    [
      "it says something else than its suggestion",
      () => (h.change = { ...h.change, target_id: "i2" }),
    ],
    [
      "its window is longer than 24 hours",
      () => (h.change = { ...h.change, undo_until: ago(-500) }),
    ],
    [
      "it was applied more than 24 hours ago",
      () => (h.change = { ...h.change, applied_at: ago(30) }),
    ],
  ])("does not list a change when %s", async (_n, forge) => {
    forge();
    wrap();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("button", { name: "Deshacer" })).toBeNull();
  });
});
