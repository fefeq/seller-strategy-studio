// specs/tanda-feedback-fede CA1 (F-013): the centre of the app shell when the person cannot be loaded. Fictional
// data, no network.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  me: { data: undefined as unknown, error: null as unknown, isPending: false, refetch: vi.fn() },
}));

vi.mock("@/hooks/use-me", () => ({ useMe: () => h.me }));
vi.mock("@/components/org-onboarding", () => ({ OrgOnboarding: () => <p>Crea una empresa</p> }));

import { ShellMain } from "./shell-main";

const show = () => render(<ShellMain outlet={<p>pantalla</p>} />);

beforeEach(() => {
  h.me = { data: undefined, error: null, isPending: false, refetch: vi.fn() };
});

describe("ShellMain", () => {
  it("a failed read shows the error with «Reintentar» and never offers to create a company", () => {
    h.me.error = { message: "Failed to fetch" };
    show();
    expect(screen.getByRole("alert").textContent).toMatch(/No hay conexión/);
    expect(screen.queryByText("Crea una empresa")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(h.me.refetch).toHaveBeenCalled();
  });
  it("offers to create a company only after a successful read with none", () => {
    h.me.data = { currentOrg: null, memberships: [], archived: [] };
    show();
    expect(screen.getByText("Crea una empresa")).toBeTruthy();
  });
  it("shows the screen with a company, a skeleton while loading", () => {
    h.me.isPending = true;
    const { unmount } = show();
    expect(screen.getByRole("status")).toBeTruthy();
    unmount();
    h.me = {
      data: { currentOrg: { org_id: "o1" } },
      error: null,
      isPending: false,
      refetch: vi.fn(),
    };
    show();
    expect(screen.getByText("pantalla")).toBeTruthy();
  });
});
