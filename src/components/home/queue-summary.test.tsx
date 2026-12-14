// T22 (specs/cola-unica D9, D18, CA12, CA17): Inicio summarises the queue and decides nothing. Fictional data.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ q: {} as Record<string, unknown> }));
vi.mock("@/hooks/use-decision-queue", () => ({ useDecisionQueue: () => h.q }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...p }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...p}>
      {children}
    </a>
  ),
}));

import { QueueSummary } from "@/components/home/queue-summary";

const item = (n: number, priority = 2) => ({ key: `s:${n}`, priority, title: `Decisión ${n}` });
const data = (items: unknown[], failed: string[] = [], asked = ["suggestions", "actions"]) => ({
  isPending: false,
  data: { items, failed, asked },
});
afterEach(cleanup);

describe("Inicio: the queue in one line", () => {
  it("names the most urgent in words and links to Sugerencias without any button; the count is said once, above (V10)", () => {
    h.q = data([item(1, 1), item(2), item(3)]);
    const { container } = render(<QueueSummary />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/inbox");
    // specs/ui-amigable D15 · V10: the card and the conclusion line already say «3»; this row does not repeat it.
    expect(link).not.toHaveTextContent(/\b3\b/);
    expect(container.querySelector(".metric")).toBeNull();
    expect(link).toHaveTextContent("Espera tu decisión");
    expect(link).toHaveTextContent("Urgente · Decisión 1");
    expect(link).toHaveTextContent("Ver todas");
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("loading shows a placeholder, no number", () => {
    h.q = { isPending: true };
    render(<QueueSummary />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getByRole("status", { name: "Cargando lo que espera tu decisión" }),
    ).toBeVisible();
  });
  it("empty is a quiet line", () => {
    h.q = data([]);
    render(<QueueSummary />);
    expect(screen.getByText("Nada espera tu decisión")).toBeInTheDocument();
  });
  it("a source unread says it may be missing something, and with nothing read never claims there is nothing", () => {
    h.q = data([item(1)], ["approvals"], ["suggestions", "actions", "approvals"]);
    render(<QueueSummary />);
    expect(screen.getByRole("link")).toHaveTextContent("No pude leer todo");
    expect(screen.getByRole("link")).toHaveTextContent("Decisión 1");
    cleanup();
    h.q = data([], ["approvals"]);
    render(<QueueSummary />);
    expect(screen.queryByText("Nada espera tu decisión")).toBeNull();
    expect(screen.getByRole("link")).toHaveTextContent(
      "No pude leer todo lo que espera tu decisión",
    );
  });
});
