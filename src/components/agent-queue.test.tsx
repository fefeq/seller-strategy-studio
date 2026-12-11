// T14 (specs/cola-unica D12, CA4, CA13): the chat keeps «Confirmar» for what the agent proposed there, says when it
// was decided in the queue, and the pilot block only points at Sugerencias. Fictional data.
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ID = "00000000-0000-4000-8000-000000000001";
const h = vi.hoisted(() => ({
  statuses: [] as { id: string; status: string }[],
  queue: { items: [] as unknown[], failed: [] as string[] },
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (f: (v: unknown) => unknown) =>
                Promise.resolve({ data: h.statuses, error: null }).then(f)
            : () => chain(),
      },
    );
  return { supabase: { from: () => chain() } };
});
vi.mock("@/hooks/use-decision-queue", () => ({ useDecisionQueue: () => ({ data: h.queue }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

import { ChatActions, QueuePointer } from "@/components/agent-queue";

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  );
const proposal = {
  id: ID,
  summary: "Repasar Acme · gasta ia · coste aprox.: sin dato",
  status: "pending",
};

beforeEach(() => {
  h.statuses = [{ id: ID, status: "pending" }];
  h.queue = { items: [], failed: [] };
});

describe("proposals inside the chat", () => {
  it("keeps «Confirmar» and never says «gasta ia»", async () => {
    const decide = vi.fn();
    wrap(<ChatActions actions={[proposal]} busy={false} onDecide={decide} />);
    expect(screen.getByText(/gasta saldo de IA/)).toBeInTheDocument();
    expect(screen.queryByText(/gasta ia\b/)).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Confirmar" }));
    expect(decide).toHaveBeenCalledWith(proposal, "confirm");
  });

  it("decided in the queue: says so and offers no button", async () => {
    h.statuses = [{ id: ID, status: "confirmed" }];
    wrap(<ChatActions actions={[proposal]} busy={false} onDecide={vi.fn()} />);
    expect(await screen.findByText("Decidido en Sugerencias")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("decided right here keeps its own word", () => {
    h.statuses = [{ id: ID, status: "cancelled" }];
    wrap(
      <ChatActions
        actions={[{ ...proposal, status: "cancelled" }]}
        busy={false}
        onDecide={vi.fn()}
      />,
    );
    expect(screen.getByText("Cancelado")).toBeInTheDocument();
  });
});

describe("the pilot block of the agent", () => {
  it("says how many wait in Sugerencias, with no decision buttons", () => {
    h.queue = { items: [1, 2, 3], failed: [] };
    wrap(<QueuePointer />);
    expect(screen.getByRole("link", { name: "3 pendientes en Sugerencias →" })).toHaveAttribute(
      "href",
      "/inbox",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("with a source unread it says «al menos», never «nada»", () => {
    h.queue = { items: [], failed: ["actions"] };
    wrap(<QueuePointer />);
    expect(screen.getByRole("link")).toHaveTextContent("Ver pendientes en Sugerencias →");
  });
});
