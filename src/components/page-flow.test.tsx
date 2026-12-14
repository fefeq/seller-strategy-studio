// specs/ui-amigable D19: on a phone the strip «Leads → Cuentas → Pipeline → Métricas» and its line go under the
// content, so the screen opens on its own title and data.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({ path: "/deals" }));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: ({ select }: { select: (r: unknown) => unknown }) =>
    select({ location: { pathname: h.path } }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

import { Page } from "@/components/page";

const show = () =>
  render(
    <Page title="Tu pipeline">
      <p>contenido</p>
    </Page>,
  );
const after = (a: Node, b: Node) =>
  !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
afterEach(() => {
  cleanup();
  h.path = "/deals";
});

describe("Page: the sales-flow strip below md", () => {
  it("is above the title only from md, and under the content only below md", () => {
    show();
    const [top, bottom, ...rest] = screen.getAllByRole("navigation", { name: "Flujo de venta" });
    expect(rest).toHaveLength(0);
    const title = screen.getByRole("heading", { level: 1 });
    const content = screen.getByText("contenido");
    expect(top!.className.split(" ")).toContain("max-md:hidden");
    expect(after(top!, title)).toBe(true);
    expect(bottom!.className.split(" ")).toContain("md:hidden");
    expect(after(content, bottom!)).toBe(true);
    expect(bottom!.textContent).toContain("Las oportunidades abiertas y su siguiente paso.");
  });

  it("outside the sales flow there is no strip at all", () => {
    h.path = "/home";
    show();
    expect(screen.queryByRole("navigation", { name: "Flujo de venta" })).toBeNull();
  });
});
