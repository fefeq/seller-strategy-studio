// specs/tanda-feedback-fede CA2 (F-014) and CA3 (F-015): the product rows keep what the person picks and types while
// saves are in flight. Fictional data, fake database, no network.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  product: {} as Record<string, unknown>,
  updates: [] as Record<string, unknown>[],
  /** Releases the pending update; the argument is the error the server answers, if any. */
  release: [] as ((error?: { message: string }) => void)[],
  hold: false,
  /** The catalogue read fails (specs/ui-amigable D9: Productos goes through ScreenState). */
  failProducts: false,
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    let patch: Record<string, unknown> | null = null;
    const q: Record<string, unknown> = {};
    const run = (): Promise<unknown> => {
      if (table === "business_lines")
        return Promise.resolve({
          data: [
            { id: "l1", name: "Línea uno", position: 0 },
            { id: "l2", name: "Línea dos", position: 1 },
          ],
          error: null,
        });
      if (!patch && h.failProducts)
        return Promise.resolve({ data: null, error: { message: "Failed to fetch" } });
      if (!patch) return Promise.resolve({ data: [{ ...h.product }], error: null });
      h.updates.push(patch);
      const p = patch;
      const apply = (error?: { message: string }) => {
        if (error) return { data: null, error };
        Object.assign(h.product, p);
        return { data: [{ id: "p1" }], error: null };
      };
      if (!h.hold) return Promise.resolve(apply());
      return new Promise((done) => h.release.push((e) => done(apply(e))));
    };
    q.select = () => q;
    q.order = () => q;
    q.eq = () => q;
    q.update = (v: Record<string, unknown>) => {
      patch = v;
      return q;
    };
    q.then = (r: (v: unknown) => unknown) => run().then(r);
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { roles: ["owner"], currentOrg: { org_id: "o1" } } }),
  useCurrency: () => ({ symbol: "€", money: (n: number) => `${n} €` }),
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/strategy-change-mark", () => ({ StrategyChangeMark: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { Route } from "./products";

const Products = Route.options.component!;
const input = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const line = () =>
  screen.getByRole<HTMLSelectElement>("combobox", { name: "Línea de negocio de Plan Pro" });

async function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Products />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(line()).toBeTruthy());
}

beforeEach(() => {
  h.product = {
    id: "p1",
    name: "Plan Pro",
    price: 10,
    cost: null,
    billing: "annual",
    active: true,
    business_line_id: null,
  };
  h.updates.length = 0;
  h.release.length = 0;
  h.hold = false;
  h.failProducts = false;
  vi.mocked(toast.error).mockClear();
});

describe("Productos: editing a row", () => {
  it("saving the price does not wipe the cost being typed (F-015)", async () => {
    await show();
    fireEvent.change(input("Precio de Plan Pro"), { target: { value: "20" } });
    fireEvent.blur(input("Precio de Plan Pro"));
    fireEvent.change(input("Coste de Plan Pro"), { target: { value: "5" } });
    await waitFor(() => expect(screen.getByText("margen: carga el costo")).toBeTruthy());
    await waitFor(() => expect(h.updates).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(input("Precio de Plan Pro").value).toBe("20");
    expect(input("Coste de Plan Pro").value).toBe("5");
    fireEvent.blur(input("Coste de Plan Pro"));
    await waitFor(() => expect(h.updates.at(-1)).toEqual({ cost: 5 }));
    await waitFor(() => expect(screen.getByText("margen 75 %")).toBeTruthy());
    expect(input("Precio de Plan Pro").value).toBe("20");
  });

  it("a refused price goes back to the saved one and leaves the other fields", async () => {
    h.hold = true;
    await show();
    fireEvent.change(input("Coste de Plan Pro"), { target: { value: "3" } });
    fireEvent.change(input("Precio de Plan Pro"), { target: { value: "99" } });
    fireEvent.blur(input("Precio de Plan Pro"));
    await waitFor(() => expect(h.release).toHaveLength(1));
    h.release[0]!({ message: "permission denied" });
    await waitFor(() => expect(input("Precio de Plan Pro").value).toBe("10"));
    expect(input("Coste de Plan Pro").value).toBe("3");
    expect(toast.error).toHaveBeenCalled();
  });

  it("the line picked with the keyboard stays while it saves (F-014)", async () => {
    h.hold = true;
    await show();
    fireEvent.change(line(), { target: { value: "l1" } });
    expect(line().value).toBe("l1");
    fireEvent.change(line(), { target: { value: "l2" } });
    expect(line().value).toBe("l2");
    await waitFor(() => expect(h.release).toHaveLength(2));
    h.release[0]!();
    await new Promise((r) => setTimeout(r, 20));
    expect(line().value).toBe("l2");
    h.release[1]!();
    await waitFor(() => expect(line().value).toBe("l2"));
    expect(h.product.business_line_id).toBe("l2");
  });

  it("a refused line goes back to the saved one and says why", async () => {
    h.hold = true;
    await show();
    fireEvent.change(line(), { target: { value: "l1" } });
    expect(line().value).toBe("l1");
    await waitFor(() => expect(h.release).toHaveLength(1));
    h.release[0]!({ message: "permission denied" });
    await waitFor(() => expect(line().value).toBe(""));
    expect(vi.mocked(toast.error).mock.calls[0]![0]).toMatch(/rol/);
  });
});

// specs/ui-amigable D9: the catalogue loads through ScreenState, so a failed read says what happened and offers
// «Reintentar» instead of an empty catalogue.
describe("Productos: loading states", () => {
  it("while the catalogue loads there is a busy region, not the empty text", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Products />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText(/Aún no hay productos/)).toBeNull();
  });

  it("a failed read shows the error with «Reintentar», never «Aún no hay productos»", async () => {
    h.failProducts = true;
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <Products />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(screen.queryByText(/Aún no hay productos/)).toBeNull();
  });
});
