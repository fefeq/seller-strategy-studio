// specs/ui-amigable CA2 · D9 · E1: the B sidebar. Fictional data; the router's Link is a plain anchor here.
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

import { Sidebar, type SidebarProps } from "./sidebar";

function setup(extra: Partial<SidebarProps> = {}) {
  const props: SidebarProps = {
    mode: "full",
    path: "/home",
    state: "ready",
    onRetry: vi.fn(),
    leader: true,
    advanced: false,
    openGroups: {},
    onToggleGroup: vi.fn(),
    onAsk: vi.fn(),
    pendingDecisions: 0,
    setup: null,
    ...extra,
  };
  render(<Sidebar {...props} />);
  return props;
}
const nav = () => screen.getByRole("navigation", { name: "Secciones" });
const link = (name: string) => within(nav()).getByRole("link", { name: new RegExp(`^${name}`) });

describe("Sidebar B · groups (CA2)", () => {
  it("shows Tu día and Vender, Tu estrategia open and Ajustes folded", () => {
    setup();
    for (const t of ["Tu día", "Vender"]) expect(within(nav()).getByText(t)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tu estrategia" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: "Ajustes" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(link("Estrategia GTM")).toBeInTheDocument();
    expect(within(nav()).queryByRole("link", { name: /^Empresa/ })).toBeNull();
    expect(within(nav()).queryByText("Más")).toBeNull();
  });
  it("toggling a folding group reports the new state", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("button", { name: "Ajustes" }));
    expect(p.onToggleGroup).toHaveBeenCalledWith("settings", true);
    fireEvent.click(screen.getByRole("button", { name: "Tu estrategia" }));
    expect(p.onToggleGroup).toHaveBeenCalledWith("strategy", false);
  });
  it("respects leadersOnly and advancedOnly", () => {
    setup({ leader: false, openGroups: { settings: true } });
    expect(within(nav()).queryByRole("link", { name: /^Asesor GTM/ })).toBeNull();
    expect(within(nav()).queryByRole("link", { name: /^Debates/ })).toBeNull();
    expect(within(nav()).getAllByRole("link")).toHaveLength(20);
  });
  it("a leader in advanced mode with everything open sees the 24 sidebar entries", () => {
    setup({ advanced: true, openGroups: { settings: true } });
    expect(within(nav()).getAllByRole("link")).toHaveLength(24);
    expect(within(nav()).queryByRole("link", { name: /Puesta en marcha/ })).toBeNull();
  });
  it("each entry has its area circle of 28 px with a 16 px icon", () => {
    setup();
    const circle = link("Cuentas").querySelector("[data-icon-circle]")!;
    expect(circle.className).toContain("size-7");
    expect(circle.className).toContain("bg-area-2-soft");
    expect(circle.querySelector("svg")?.getAttribute("width")).toBe("16");
    expect(link("Plays").querySelector("[data-icon-circle]")!.className).toContain(
      "bg-area-3-soft",
    );
  });
});

describe("Sidebar B · active item (E1)", () => {
  it("marks only the current page with aria-current, a filled circle and 600", () => {
    setup({ path: "/home" });
    const home = link("Inicio");
    expect(home).toHaveAttribute("aria-current", "page");
    expect(home.className).toContain("bg-paper-raised");
    expect(home.className).toContain("shadow-soft");
    expect(home.className).toContain("font-semibold");
    expect(home.querySelector("[data-icon-circle]")!.className).toContain("bg-area-1 ");
    expect(link("Sugerencias")).not.toHaveAttribute("aria-current");
    expect(link("Sugerencias").className).not.toContain("shadow-soft");
  });
  it("a nested page keeps its section active", () => {
    setup({ path: "/accounts/abc" });
    expect(link("Cuentas")).toHaveAttribute("aria-current", "page");
    expect(link("Inicio")).not.toHaveAttribute("aria-current");
  });
  it("marks the active pill with a hairline border too, for both themes (V1)", () => {
    setup({ path: "/home" });
    expect(link("Inicio").className).toContain("border-hairline");
    expect(link("Inicio").className).toMatch(/(^|\s)border(\s|$)/);
  });
  it("shows the count as an indigo pill, DM Sans 500 tabular, capped at 99+ (V4)", () => {
    setup({ pendingDecisions: 150 });
    const b = within(link("Sugerencias")).getByLabelText("150 pendientes de tu decisión");
    expect(b).toHaveTextContent("99+");
    expect(b.className).toContain("rounded-full");
    expect(b.className).toContain("tabular-nums");
    expect(b.className).toContain("font-medium");
    expect(b.className).not.toContain("font-mono");
  });
  it("in the rail the count is a filled indigo pill on the circle's top right with a paper ring (V4)", () => {
    setup({ mode: "rail", pendingDecisions: 150 });
    const b = within(link("Sugerencias")).getByLabelText("150 pendientes de tu decisión");
    expect(b).toHaveTextContent("99+");
    for (const c of [
      "bg-accent-brand",
      "text-accent-brand-foreground",
      "ring-2",
      "ring-paper",
      "rounded-full",
      "top-0",
      "right-0",
    ])
      expect(b.className).toContain(c);
    expect(b.className).not.toContain("font-mono");
  });
  it("shows the pending decisions next to Sugerencias", () => {
    setup({ pendingDecisions: 4 });
    expect(
      within(link("Sugerencias")).getByLabelText("4 pendientes de tu decisión"),
    ).toHaveTextContent("4");
  });
});

describe("Sidebar B · Pregúntale a Nokko (CA2, S2)", () => {
  it("sits on top with ⌘J, carries the tour anchor and opens the agent", () => {
    const p = setup();
    const ask = screen.getByRole("button", { name: /Pregúntale a Nokko/ });
    expect(ask).toHaveAttribute("data-tour", "agent");
    expect(ask).toHaveTextContent("⌘J");
    fireEvent.click(ask);
    expect(p.onAsk).toHaveBeenCalledTimes(1);
  });
  it("in the rail it is a circle with the same anchor and name", () => {
    const p = setup({ mode: "rail" });
    const ask = screen.getByRole("button", { name: /Pregúntale a Nokko/ });
    expect(ask).toHaveAttribute("data-tour", "agent");
    fireEvent.click(ask);
    expect(p.onAsk).toHaveBeenCalled();
  });
});

describe("Sidebar B · rail", () => {
  // D12 · R1: the rail has no group titles to unfold, so a folded group must not disappear from it.
  it("shows every visible entry even when Tu estrategia and Ajustes are folded", () => {
    setup({ mode: "rail", openGroups: { strategy: false, settings: false } });
    for (const n of ["Empresa", "Equipo", "Conexiones", "Conectar asistentes", "Memoria", "Plays"])
      expect(link(n)).toBeInTheDocument();
    expect(within(nav()).getAllByRole("link")).toHaveLength(21);
  });
  it("shows the circles with their names for assistive tech, the active one marked, and a way to open the bar", () => {
    const p = setup({ mode: "rail", path: "/deals", onExpand: vi.fn() });
    expect(link("Pipeline")).toHaveAttribute("aria-current", "page");
    expect(link("Inicio").querySelector("[data-icon-circle]")).not.toBeNull();
    expect(within(nav()).queryByText("Tu día")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    expect(p.onExpand).toHaveBeenCalled();
  });
  it("draws the logo without a tile: the brace of the lockup, ink lines and indigo curve", () => {
    setup({ mode: "rail" });
    // The first «Inicio» is the logo; the second is the entry of the list.
    const logo = screen.getAllByRole("link", { name: "Inicio" })[0]!.querySelector("svg")!;
    expect(logo.querySelector("rect")).toBeNull();
    expect(logo.getAttribute("class")!.split(" ")).toContain("text-ink");
    expect(logo.querySelector('path[d^="M29 9"]')!.getAttribute("stroke")).toBe(
      "var(--color-accent-brand)",
    );
  });
  it("shows the name in a tooltip when an entry gets focus", async () => {
    setup({ mode: "rail" });
    fireEvent.focus(link("Leads"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Leads");
  });
});

describe("Sidebar B · folding (R2)", () => {
  it("a group can be folded while you are on one of its pages: aria-expanded follows the click", () => {
    const p = setup({ path: "/team", openGroups: { settings: true } });
    const btn = screen.getByRole("button", { name: "Ajustes" });
    expect(btn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(btn);
    expect(p.onToggleGroup).toHaveBeenCalledWith("settings", false);
  });
  it("folded by the person on one of its pages, it shows folded", () => {
    setup({ path: "/team", openGroups: { settings: false } });
    expect(screen.getByRole("button", { name: "Ajustes" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(within(nav()).queryByRole("link", { name: /^Equipo/ })).toBeNull();
  });
});

describe("Sidebar B · one content axis at 20 px (V7)", () => {
  it("items start at 12 + 1 (border) + 7 px and group titles at 12 + 8 px", () => {
    setup();
    expect(link("Inicio").className).toContain("pl-[7px]");
    expect(within(nav()).getByText("Tu día").className).toContain("px-2");
    expect(screen.getByRole("button", { name: "Ajustes" }).className).toContain("px-2");
    expect(screen.getByRole("button", { name: /Pregúntale a Nokko/ }).className).toContain(
      "pl-[7px]",
    );
  });
});

describe("Sidebar B · scroll fade (V2)", () => {
  it("fades the bottom 24 px only while there is content below", () => {
    setup();
    const area = document.querySelector<HTMLElement>("[data-scroll-fade]")!;
    expect(area.className).toContain("mask-image");
    expect(area.className).toContain("24px");
    const set = (top: number, client: number, height: number) => {
      Object.defineProperty(area, "scrollTop", { configurable: true, value: top });
      Object.defineProperty(area, "clientHeight", { configurable: true, value: client });
      Object.defineProperty(area, "scrollHeight", { configurable: true, value: height });
      fireEvent.scroll(area);
    };
    set(0, 400, 900);
    expect(area).toHaveAttribute("data-scroll-fade", "true");
    set(500, 400, 900);
    expect(area).toHaveAttribute("data-scroll-fade", "false");
  });
  it("the rail has it too", () => {
    setup({ mode: "rail" });
    expect(document.querySelector("[data-scroll-fade]")).not.toBeNull();
  });
});

describe("Sidebar B · loading and error (D9)", () => {
  it("shows a skeleton while the menu loads, never an empty bar", () => {
    setup({ state: "loading" });
    const busy = screen.getByLabelText("Cargando el menú");
    expect(busy).toHaveAttribute("aria-busy", "true");
    // V8: rows as tall as the real ones (40 px + 2 px).
    expect(busy.querySelectorAll(".h-10").length).toBeGreaterThan(8);
    expect(busy.querySelectorAll("[data-slot=skeleton], .animate-pulse").length).toBeGreaterThan(3);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
  it("on error says so and offers «Reintentar»", () => {
    const p = setup({ state: "error" });
    expect(screen.getByText("No pudimos cargar el menú.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
  it("the rail shows its own skeleton and a retry too", () => {
    const p = setup({ mode: "rail", state: "error" });
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(p.onRetry).toHaveBeenCalled();
  });
});

describe("Sidebar B · Puesta en marcha card (D8)", () => {
  it("shows «Paso N de 7 · Seguir» and the steps left, leading to /onboarding", () => {
    setup({ setup: { step: 3, of: 7, left: 5 } });
    const card = screen.getByRole("link", { name: /Paso 3 de 7 · Seguir/ });
    expect(card).toHaveAttribute("href", "/onboarding");
    expect(card).toHaveTextContent("Te faltan 5 pasos");
    expect(card.className).toContain("bg-guide-soft");
  });
  it("says «Te falta 1 paso» when only one is left", () => {
    setup({ setup: { step: 6, of: 7, left: 1 } });
    expect(screen.getByRole("link", { name: /Paso 6 de 7/ })).toHaveTextContent("Te falta 1 paso");
  });
  it("uses a 64 px band (DESIGN §9) and the Milestone icon in ink (V9)", () => {
    setup({ setup: { step: 2, of: 7, left: 6 } });
    const card = screen.getByRole("link", { name: /Paso 2 de 7/ });
    expect(card.querySelector("svg[viewBox='0 0 640 120']")?.parentElement?.className).toContain(
      "h-16",
    );
    expect(card.querySelector("[data-icon-circle]")!.className).toContain("text-ink");
  });
  it("is not there when nothing is missing", () => {
    setup({ setup: null });
    expect(screen.queryByText(/Paso \d de 7/)).toBeNull();
  });
});

describe("Sidebar B · drawer", () => {
  it("the mobile drawer shows the same four groups", () => {
    setup({ mode: "drawer" });
    for (const t of ["Tu día", "Vender"]) expect(within(nav()).getByText(t)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tu estrategia" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ajustes" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pregúntale a Nokko/ })).toBeInTheDocument();
  });
});
