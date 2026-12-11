// specs/bucle-visible D9, CA8 (T17, T18, E11, E12, E13): the changed block says so, opens «Antes | Después» and undoes only
// within 24 h. Fictional data.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  roles: ["owner"],
  undo: vi.fn(),
  changes: [] as Record<string, unknown>[],
  suggestions: [] as Record<string, unknown>[],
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
                  data:
                    table === "suggestions"
                      ? h.suggestions
                      : table === "profiles"
                        ? [{ id: "u2", full_name: "Ana Prueba" }]
                        : h.changes,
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

import { StrategyChangeMark } from "@/components/strategy-change-mark";
import { NO_UNDO } from "@/lib/strategy-weekly";
import { buildStrategySuggestion } from "@/lib/strategy-suggestions";

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const sug = (id: string, value: string, cause = "review:aaaa") => {
  const s = buildStrategySuggestion({
    element: "positioning",
    kind: "change",
    action_type: "strategy_change",
    cause,
    priority: 2,
    title: "t",
    body: "b",
    evidence: [{ table: "positioning", id: "p1", label: "P" }],
    change: { table: "positioning", op: "update", id: "p1", values: { category: value } },
  });
  return { id, status: "approved", strategy: s.strategy, dedupe_key: s.dedupe_key };
};
const change = (id: string, sid: string, value: string, hours: number, by = "u1") => ({
  id,
  suggestion_id: sid,
  element: "positioning",
  op: "update",
  target_table: "positioning",
  target_id: "p1",
  values: { category: value },
  base: { category: "Lema anterior" },
  status: "applied",
  applied_at: ago(hours),
  undo_until: ago(hours - 24),
  decided_by: by,
});

beforeEach(() => {
  h.roles = ["owner"];
  h.undo.mockReset();
  h.suggestions = [sug("s1", "Lema nuevo")];
  h.changes = [change("c1", "s1", "Lema nuevo", 3)];
});

const wrap = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <StrategyChangeMark table="positioning" />
    </QueryClientProvider>,
  );

describe("StrategyChangeMark", () => {
  it("within 24 h: line, «Antes | Después», who applied it and «Deshacer» once (T17)", async () => {
    h.undo.mockResolvedValue({ ok: true, message: "Deshecho" });
    wrap();
    expect(await screen.findByText(/Cambiado el .* por la revisión con IA/)).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "ver antes/después" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Lema anterior")).toBeInTheDocument();
    expect(screen.getByText("Lema nuevo")).toBeInTheDocument();
    expect(screen.getByText("Después")).toBeInTheDocument();
    expect(screen.getByText(/Aplicado por ti el /)).toBeInTheDocument();
    expect(screen.getByText(/Puedes deshacerlo hasta el /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(h.undo).toHaveBeenCalledWith({ data: { id: "c1" } }));
    expect(h.undo).toHaveBeenCalledTimes(1);
  });

  it("after 24 h it stays visible without «Deshacer» (T18, E12)", async () => {
    h.changes = [change("c1", "s1", "Lema nuevo", 25)];
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "ver antes/después" }));
    expect(screen.getByText("Lema nuevo")).toBeInTheDocument();
    expect(screen.getByText(NO_UNDO)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Deshacer" })).toBeNull();
  });

  it("with 3 changes it shows the last one and «y 2 cambios más»; a change not from the review says so", async () => {
    h.suggestions = [sug("s1", "A"), sug("s2", "B", "otra"), sug("s3", "C")];
    h.changes = [
      change("c2", "s2", "B", 1, "u2"),
      change("c1", "s1", "A", 2),
      change("c3", "s3", "C", 3),
    ];
    wrap();
    expect(
      await screen.findByText(/Cambiado el .* por una sugerencia de estrategia/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ver antes/después" }));
    expect(screen.getByText(/Aplicado por Ana Prueba el /)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "y 2 cambios más" }));
    expect(screen.getAllByRole("button", { name: "Deshacer" })).toHaveLength(3);
  });

  it("a row that is not what its suggestion proposed is not shown (D25)", async () => {
    h.changes = [{ ...change("c1", "s1", "Lema nuevo", 3), values: { category: "Otro" } }];
    wrap();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/Cambiado el/)).toBeNull();
  });

  it("R10: a change without its date shows no line, never «NaN»", async () => {
    h.changes = [{ ...change("c1", "s1", "Lema nuevo", 3), applied_at: null }];
    wrap();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/Cambiado el/)).toBeNull();
    expect(document.body.textContent).not.toContain("NaN");
  });

  it.each([["ae"], ["sdr"], ["marketing"]])("%s sees nothing (E13)", async (role) => {
    h.roles = [role];
    wrap();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/Cambiado el/)).toBeNull();
  });
});
