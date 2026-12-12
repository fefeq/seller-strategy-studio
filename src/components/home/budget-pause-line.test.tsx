// specs/tanda-flujos CA6 (P-048): Inicio shows one quiet line when the EUR limit has paused the automatic work.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ roles: ["owner"], read: vi.fn() }));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: () => h.read,
}));
vi.mock("@/lib/orchestrator.functions", () => ({ orchestratorStatus: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, children }: { to: string; hash?: string; children: React.ReactNode }) => (
    <a href={`${to}${hash ? `#${hash}` : ""}`}>{children}</a>
  ),
}));

import { BudgetPauseLine } from "@/components/home/budget-pause-line";

const wrap = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BudgetPauseLine />
    </QueryClientProvider>,
  );

beforeEach(() => {
  h.roles = ["owner"];
  h.read.mockReset();
});
afterEach(cleanup);

describe("BudgetPauseLine", () => {
  it("is silent while the budget is not paused", async () => {
    h.read.mockResolvedValue({ paused: false });
    const { container } = wrap();
    await vi.waitFor(() => expect(h.read).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
  it("is silent when the read fails", async () => {
    h.read.mockRejectedValue(new Error("x"));
    const { container } = wrap();
    await vi.waitFor(() => expect(h.read).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
  it("Owner: says it is paused and links to the limit field", async () => {
    h.read.mockResolvedValue({ paused: true });
    wrap();
    await screen.findByText(/en pausa por el límite mensual/);
    expect(screen.getByRole("link", { name: "Subir el límite" }).getAttribute("href")).toBe(
      "/integrations#limite-eur",
    );
  });
  it("anyone else: asked to ask the Owner", async () => {
    h.roles = ["ae"];
    h.read.mockResolvedValue({ paused: true });
    wrap();
    await screen.findByText(/Pídele al Owner que suba el límite/);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
