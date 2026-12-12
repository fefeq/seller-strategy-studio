// specs/tanda-flujos-menores CA4 (P-055): a task with no account and no link is no dead end in «Hoy».
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  updates: [] as { patch: unknown; id: unknown }[],
  open: vi.fn(),
  tasks: [
    {
      id: "t1",
      title: "Llamar a proveedor",
      due_date: null,
      created_at: "2026-11-20T00:00:00Z",
      account_id: null,
    },
    {
      id: "t2",
      title: "Preparar demo",
      due_date: null,
      created_at: "2026-11-20T00:00:00Z",
      account_id: "a1",
    },
  ],
}));

vi.mock("@/integrations/supabase/client", () => {
  const select = () => {
    const q: Record<string, unknown> = {};
    q.eq = () => q;
    q.limit = () => q;
    q.then = (f: (v: unknown) => unknown) =>
      Promise.resolve({ data: h.tasks, error: null }).then(f);
    return q;
  };
  return {
    supabase: {
      from: (t: string) =>
        t === "tasks"
          ? {
              select,
              update: (patch: unknown) => ({
                eq: (_c: string, id: unknown) => {
                  h.updates.push({ patch, id });
                  return Promise.resolve({ error: null });
                },
              }),
            }
          : {
              select: () => ({
                eq: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }),
              }),
            },
    },
  };
});
vi.mock("@/components/home/queue-summary", () => ({ QueueSummary: () => null }));
vi.mock("@/components/home/strategy-week-line", () => ({ StrategyWeekLine: () => null }));
vi.mock("@/components/home/budget-pause-line", () => ({ BudgetPauseLine: () => null }));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: h.open }) }));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: ["ae"], currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

import { TodayInbox } from "@/components/home/today-inbox";

const wrap = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TodayInbox meetings={[]} />
    </QueryClientProvider>,
  );

describe("«Hoy»: tarea suelta", () => {
  it("ofrece «Marcar como hecha» y «Pedir al agente» sólo en la tarea sin cuenta", async () => {
    wrap();
    expect(await screen.findByText("Llamar a proveedor")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Marcar como hecha/ })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Pedir al agente/ })).toHaveLength(1);
  });

  it("marca la tarea como hecha con su id real", async () => {
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: /Marcar como hecha/ }));
    await waitFor(() => expect(h.updates).toEqual([{ patch: { done: true }, id: "t1" }]));
  });

  it("abre el agente con la tarea", async () => {
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: /Pedir al agente/ }));
    expect(h.open).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: expect.stringContaining("Llamar a proveedor") }),
    );
  });
});
