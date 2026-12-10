// specs/arreglos-auditoria · P-021: «Crear lead» checks the error and a double tap creates one lead.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ inserts: 0, fail: false, error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: h.success, error: h.error } }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [] }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/components/background", () => ({ useLeadTouched: () => vi.fn() }));
vi.mock("@/components/entity-combobox", () => ({
  useAccountOptions: () => ({ data: [] }),
  EntityCombobox: (p: { value: string; onChange: (t: string, a: null) => void }) => (
    <input
      aria-label="Empresa"
      value={p.value}
      onChange={(e) => p.onChange(e.target.value, null)}
    />
  ),
}));
vi.mock("@/components/date-field", () => ({ DateField: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const lookup = {
    select: () => lookup,
    ilike: () => lookup,
    limit: () => lookup,
    maybeSingle: async () => ({ data: null, error: null }),
    insert: () => {
      h.inserts++;
      return {
        select: () => ({
          single: async () =>
            h.fail
              ? { data: null, error: { message: "denied", code: "42501" } }
              : { data: { id: "l1" }, error: null },
        }),
      };
    },
  };
  return { supabase: { from: () => lookup } };
});

import { NewLead } from "./lead-dialogs";

function open() {
  render(<NewLead segments={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "+ Nuevo lead" }));
  fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Acme" } });
  return screen.getByRole("button", { name: /Crear lead|Creando/ });
}

beforeEach(() => {
  h.inserts = 0;
  h.fail = false;
  h.error.mockReset();
  h.success.mockReset();
});
afterEach(cleanup);

describe("P-021: Crear lead", () => {
  it("a double tap creates one lead", async () => {
    const button = open();
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(h.success).toHaveBeenCalled());
    expect(h.inserts).toBe(1);
  });
  it("says why it failed and lets the person try again", async () => {
    h.fail = true;
    const button = open();
    fireEvent.click(button);
    await waitFor(() => expect(h.error).toHaveBeenCalledWith(expect.stringMatching(/rol/)));
    await waitFor(() => expect(button).toBeEnabled());
    expect(h.success).not.toHaveBeenCalled();
  });
});
