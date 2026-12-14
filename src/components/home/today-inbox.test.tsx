// V2 «cola sin culpa acumulada»: with a time budget, «Hoy» shows only the rows that fit and says, calmly, that the
// rest stays paused. Supabase is mocked; the queue summary has its own test.
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const tasks = vi.hoisted(() =>
  Array.from({ length: 7 }, (_, i) => ({
    id: `t${i}`,
    title: `Tarea ${i}`,
    due_date: null,
    created_at: "2026-11-20T00:00:00Z",
    account_id: null,
  })),
);

vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) =>
                Promise.resolve({ data: table === "tasks" ? tasks : null, error: null }).then(f)
            : () => chain(table),
      },
    );
  return { supabase: { from: (t: string) => chain(t) } };
});
vi.mock("@/components/home/queue-summary", () => ({ QueueSummary: () => null }));
const queue = vi.hoisted(() => ({
  value: { data: { items: [] as unknown[], failed: [] as string[] }, isPending: false },
}));
vi.mock("@/hooks/use-decision-queue", () => ({ useDecisionQueue: () => queue.value }));
vi.mock("@/components/home/strategy-week-line", () => ({ StrategyWeekLine: () => null }));
vi.mock("@/components/home/budget-pause-line", () => ({ BudgetPauseLine: () => null }));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: ["ae"], currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

import { TodayInbox } from "@/components/home/today-inbox";

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("TodayInbox with a time budget", () => {
  it("30 min shows the 4 highest-signal rows and pauses the rest without guilt", async () => {
    wrap(<TodayInbox meetings={[]} budget="30" controls={<span>selector</span>} />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("selector")).toBeInTheDocument();
    expect(
      screen.getByText(/El resto \(3\) queda guardado en pausa, sin vencerse\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/vencid|atrasad/i)).toBeNull();
  });
  it("15 min shows 2; 1 h shows all 7 with no paused note", async () => {
    const { unmount } = wrap(<TodayInbox meetings={[]} budget="15" />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(2);
    unmount();
    wrap(<TodayInbox meetings={[]} budget="60" />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(7);
    expect(screen.queryByText(/en pausa/)).toBeNull();
  });
});

describe("«Hoy» keeps the anchor of the guided tour (S2, E-3.11)", () => {
  it("the list carries data-tour=home-today and its rows sit on paper-edge, radius 16, with a 36 px circle", async () => {
    const { container } = wrap(<TodayInbox meetings={[]} budget="60" />);
    await screen.findAllByRole("listitem");
    expect(container.querySelector('[data-tour="home-today"]')).not.toBeNull();
    const row = screen.getAllByRole("listitem")[0]!.firstElementChild!;
    expect(row.className).toMatch(/bg-paper-edge/);
    expect(row.className).toMatch(/rounded-xl/);
    expect(row.querySelector("[data-icon-circle]")?.className).toMatch(/size-9/);
  });
});

describe("V5 (specs/ui-amigable D15): nothing for today is one quiet line", () => {
  it("no rows and nothing waiting: one text-meta line and no 15/30/1 h chips", async () => {
    const saved = tasks.splice(0, tasks.length);
    try {
      const { container } = wrap(
        <TodayInbox meetings={[]} budget="30" controls={<span>selector</span>} />,
      );
      const line = await screen.findByText(
        "Nada espera tu decisión. Sin reuniones, tareas ni respuestas para hoy.",
      );
      expect(line.className).toMatch(/text-meta/);
      expect(screen.queryByText("selector")).toBeNull();
      expect(container.querySelector('[data-tour="home-today"]')).not.toBeNull();
    } finally {
      tasks.push(...saved);
    }
  });
  it("with decisions waiting the list keeps its chips even with no rows", async () => {
    const saved = tasks.splice(0, tasks.length);
    queue.value = { data: { items: [{ key: "s:1" }], failed: [] }, isPending: false };
    try {
      wrap(<TodayInbox meetings={[]} budget="30" controls={<span>selector</span>} />);
      expect(await screen.findByText("selector")).toBeInTheDocument();
    } finally {
      tasks.push(...saved);
      queue.value = { data: { items: [], failed: [] }, isPending: false };
    }
  });
});

describe("Inicio wiring (source guard)", () => {
  it("passes the time budget to «Hoy» and shows the excluded count only from a real list", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/routes/_authenticated/home.tsx", "utf8");
    const ask = readFileSync("src/components/home/ask-nokko.tsx", "utf8");
    expect(src).toMatch(/budget=\{budget\}/);
    // P13: the trust line moved under the field of Nokko.
    expect(ask).toMatch(/Nada sale sin tu permiso/);
    expect(src).toMatch(/isDemoMode\(\) \? DEMO_EXCLUDED_DOMAINS\.length : null/);
    expect(src).toMatch(/excluded=\{excluded\}/);
    expect(src + ask).not.toMatch(/14 dominios/);
  });
  it("X5: the active time chip is a B pill (indigo soft + indigo border), never filled ink", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/routes/_authenticated/home.tsx", "utf8");
    const picker = src.slice(src.indexOf("function BudgetPicker"));
    expect(picker).not.toMatch(/bg-ink\b|border-ink\b/);
    expect(picker).toMatch(/bg-accent-brand-soft/);
    expect(picker).toMatch(/border-accent-brand/);
  });
});
