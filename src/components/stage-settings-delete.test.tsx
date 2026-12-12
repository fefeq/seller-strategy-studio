// specs/tanda-flujos CA3 (P-045): borrar una etapa pregunta con el número de deals y el botón lleva texto.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DEFAULT_STAGES } from "@/lib/stages";

const h = vi.hoisted(() => ({
  dealCount: 0,
  answer: true,
  asked: [] as { title: string; body?: string }[],
  deleted: 0,
}));

vi.mock("@/integrations/supabase/client", () => {
  const builder = (table: string, op = ""): object =>
    new Proxy(
      {},
      {
        get: (_t, p) => {
          if (p === "then")
            return (f: (v: unknown) => unknown) => {
              if (table === "deals")
                return Promise.resolve({ count: h.dealCount, error: null }).then(f);
              if (op === "delete") h.deleted += 1;
              return Promise.resolve({
                data:
                  op === "delete"
                    ? [{ id: "x" }]
                    : DEFAULT_STAGES.map((s) => ({ ...s, id: s.key })),
                error: null,
              }).then(f);
            };
          return (...args: unknown[]) => {
            void args;
            return builder(table, p === "delete" ? "delete" : op);
          };
        },
      },
    );
  return { supabase: { from: (t: string) => builder(t), rpc: async () => ({ error: null }) } };
});
vi.mock("@/components/confirm-dialog", () => ({
  askConfirm: async (title: string, o?: { body?: string }) => {
    h.asked.push({ title, body: o?.body });
    return h.answer;
  },
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import { toast } from "sonner";
import { StageSettings } from "@/components/stage-settings";

async function setup() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <StageSettings canEdit />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("Etapas"));
  await screen.findByLabelText("Nombre de la etapa Cualificado");
}
afterEach(() => {
  cleanup();
  h.asked = [];
  h.deleted = 0;
});

describe("CA3 borrar etapa", () => {
  it("the button carries the word «Borrar» (P6) and asks before deleting", async () => {
    h.dealCount = 0;
    h.answer = true;
    await setup();
    const btn = await screen.findByRole("button", { name: /Borrar Cualificado/ });
    expect(btn.textContent).toContain("Borrar");
    fireEvent.click(btn);
    await waitFor(() => expect(h.deleted).toBe(1));
    expect(h.asked[0]?.title).toContain("Cualificado");
    expect(h.asked[0]?.body).toContain("No tiene deals");
  });
  it("does not delete when the question is dismissed", async () => {
    h.dealCount = 0;
    h.answer = false;
    await setup();
    fireEvent.click(await screen.findByRole("button", { name: /Borrar Cualificado/ }));
    await waitFor(() => expect(h.asked.length).toBe(1));
    expect(h.deleted).toBe(0);
  });
  it("with deals inside it says how many and does not delete", async () => {
    h.dealCount = 3;
    h.answer = true;
    await setup();
    fireEvent.click(await screen.findByRole("button", { name: /Borrar Cualificado/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(
      String((toast.error as unknown as { mock: { calls: string[][] } }).mock.calls[0]?.[0]),
    ).toContain("3 deals");
    expect(h.deleted).toBe(0);
  });
});
