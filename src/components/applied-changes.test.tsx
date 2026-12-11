// S18 · T24 (specs/cola-unica): the 24 h undo of applied strategy changes stays in Sugerencias, outside the queue,
// and only for who may apply them (D19). Fictional data.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ roles: ["owner"], undo: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const row = {
    id: "c1",
    element: "icp",
    op: "update",
    target_table: "icp_profiles",
    values: { industry: "Logística" },
    base: { industry: "Retail" },
  };
  const chain = (): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) => Promise.resolve({ data: [row], error: null }).then(f)
            : () => chain(),
      },
    );
  return { supabase: { from: () => chain() } };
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
    expect(screen.getByText(/Retail → Logística/)).toBeInTheDocument();
    await waitFor(() => expect(h.undo).toHaveBeenCalledWith({ data: { id: "c1" } }));
  });

  it("an AE sees nothing", async () => {
    h.roles = ["ae"];
    wrap();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
