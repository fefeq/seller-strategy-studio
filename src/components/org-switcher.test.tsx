// specs/ui-amigable D12 · V3: the company switcher of the B sidebar. Fictional data; database and router faked.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/components/org-create", () => ({ OrgCreateForm: () => null }));

import { OrgSwitcher } from "./org-switcher";
import type { Membership } from "@/hooks/use-me";

const m = (org_id: string, name: string): Membership =>
  ({ org_id, name, role: "owner", currency: "EUR" }) as unknown as Membership;

function mount() {
  const acme = m("o1", "Empresa Uno");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrgSwitcher
        memberships={[acme, m("o2", "Empresa Dos")]}
        archived={[]}
        current={acme}
        userId="u1"
      />
    </QueryClientProvider>,
  );
}

describe("OrgSwitcher B (V3)", () => {
  it("is a 40 px pill without fill: name in 600 and the up-down chevron on the right, no role", () => {
    mount();
    const trigger = screen.getByRole("button", { name: /Empresa Uno/ });
    for (const c of ["rounded-full", "md:min-h-10", "hover:bg-paper-sunk"])
      expect(trigger.className).toContain(c);
    expect(trigger.className).not.toMatch(/sidebar-|rounded-md|(^|\s)bg-|(^|\s)border(\s|$)/);
    expect(trigger.querySelector(".font-semibold")).toHaveTextContent("Empresa Uno");
    expect(trigger.querySelector("svg")?.getAttribute("width")).toBe("16");
    expect(trigger).not.toHaveTextContent("Owner");
  });
  it("marks the current company with a Check icon, not a «✓» character", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Empresa Uno/ }));
    const current = screen
      .getAllByRole("button")
      .find((b) => b.textContent?.includes("Empresa Uno") && b.closest("[role=dialog]"))!;
    expect(current.textContent).not.toContain("✓");
    expect(current.querySelector("svg.lucide-check")).not.toBeNull();
    expect(current).toHaveTextContent("Actual");
  });
});
