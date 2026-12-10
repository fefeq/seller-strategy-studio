// specs/arreglos-auditoria · P-018: «Pedir descuento» and the joint action plan check the error and send once.
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  writes: [] as string[],
  fail: false,
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: h.success, error: h.error } }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const answer = () =>
    Promise.resolve({ error: h.fail ? { message: "denied", code: "42501" } : null });
  return {
    supabase: {
      from: (table: string) => ({
        insert: () => (h.writes.push(table), answer()),
        update: () => ({ eq: () => (h.writes.push(table), answer()) }),
      }),
    },
  };
});

import { useDealActions } from "./use-deal-actions";

const setup = () => renderHook(() => useDealActions("d1"));
const discount = { title: "Descuento para Demo", evidence: "Importe: 100 €." };

beforeEach(() => {
  h.writes.length = 0;
  h.fail = false;
  h.success.mockReset();
  h.error.mockReset();
});

describe("P-018: Pedir descuento", () => {
  it("says it was sent only when it was", async () => {
    h.fail = true;
    const { result } = setup();
    await act(() => result.current.requestDiscount(discount));
    expect(h.error).toHaveBeenCalledWith(expect.stringMatching(/rol/));
    expect(h.success).not.toHaveBeenCalled();
  });
  it("a double click sends one request", async () => {
    const { result } = setup();
    await act(async () => {
      await Promise.all([
        result.current.requestDiscount(discount),
        result.current.requestDiscount(discount),
      ]);
    });
    expect(h.writes).toEqual(["approvals"]);
    expect(h.success).toHaveBeenCalledTimes(1);
  });
});

describe("P-018: joint action plan", () => {
  it("keeps what was typed when the milestone is not saved", async () => {
    h.fail = true;
    const { result } = setup();
    act(() => result.current.setNewItem("Revisión de seguridad"));
    await act(() => result.current.addItem());
    expect(h.error).toHaveBeenCalled();
    expect(result.current.newItem).toBe("Revisión de seguridad");
  });
  it("a double click adds one milestone and clears the field", async () => {
    const { result } = setup();
    act(() => result.current.setNewItem("Revisión de seguridad"));
    await act(async () => {
      await Promise.all([result.current.addItem(), result.current.addItem()]);
    });
    expect(h.writes).toEqual(["mutual_action_items"]);
    expect(result.current.newItem).toBe("");
  });
  it("says it when ticking a milestone fails", async () => {
    h.fail = true;
    const { result } = setup();
    await act(() => result.current.toggle("i1", true));
    expect(h.error).toHaveBeenCalled();
  });
});
