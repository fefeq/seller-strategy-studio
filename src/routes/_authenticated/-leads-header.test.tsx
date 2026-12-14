// specs/ui-amigable D19 (P12): the header of Leads is one primary, one outline and «Más acciones». The outline is
// «Calificar con IA» while leads wait for it, else «Subir CSV»; on a phone both live in the menu.
// «-» so the router ignores it. Fictional data.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { readQualSettings } from "@/lib/lead-qualification";
import { DEFAULT_LEAD_SLA } from "@/lib/lead-funnel";

const h = vi.hoisted(() => ({
  leads: [] as Record<string, unknown>[],
  roles: ["owner"] as string[],
  running: false,
  start: vi.fn(),
  upserts: [] as Record<string, unknown>[],
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain: object = new Proxy(
    {},
    {
      get: (_t, p) => {
        if (p === "then")
          return (f: (v: unknown) => unknown) =>
            Promise.resolve({ data: { auto_enrich: true }, error: null }).then(f);
        if (p === "upsert")
          return (row: Record<string, unknown>) => {
            h.upserts.push(row);
            return chain;
          };
        return () => chain;
      },
    },
  );
  return { supabase: { from: () => chain } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@/hooks/use-leads", () => ({
  useLeads: () => ({
    data: {
      leads: h.leads,
      deals: [],
      segments: [],
      icps: [],
      accounts: [],
      sla: DEFAULT_LEAD_SLA,
      qualSettings: readQualSettings({}),
    },
    isPending: false,
    error: null,
    refetch: () => {},
  }),
}));
vi.mock("@/hooks/use-paused-sources", () => ({ usePausedSources: () => ({ data: [] }) }));
vi.mock("@/hooks/screen-queries", () => ({ prepareLeads: () => null }));
vi.mock("@/components/background", () => ({
  useJob: () => ({ job: undefined, running: h.running, start: h.start }),
  useLeadTouched: () => () => {},
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => vi.fn(),
  }),
  useNavigate: () => vi.fn(),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [k: string]: unknown }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/company-logo", () => ({ CompanyLogo: () => null }));
vi.mock("@/components/quick-actions", () => ({ LeadQuickActions: () => null }));
vi.mock("@/components/leads/lead-detail", () => ({ LeadDetail: () => null }));
vi.mock("@/components/board-dnd", () => ({
  BoardDnd: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DragCard: ({ children }: { children: (d: object) => ReactNode }) => (
    <div>{children({ dragging: false })}</div>
  ),
  DropColumn: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { Route } from "./leads.index";

function show() {
  const C = (Route.options as unknown as { component: () => React.JSX.Element }).component;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <C />
    </QueryClientProvider>,
  );
}
const lead = (o: Record<string, unknown> = {}) => ({
  id: "l1",
  company: "Ficticia Norte",
  contact_name: null,
  email: null,
  stage: "new",
  source: null,
  segment_id: null,
  next_step_at: null,
  qualification: null,
  qualified_at: null,
  created_at: new Date().toISOString(),
  stage_changed_at: new Date().toISOString(),
  ...o,
});
const header = () => screen.getByRole("heading", { level: 1 }).parentElement!.nextElementSibling!;
const headerNames = () =>
  Array.from(header().querySelectorAll("button, a")).map((b) => b.textContent);
const openMenu = () =>
  fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones" }), { key: "Enter" });
const items = () => Array.from(document.querySelectorAll('[role^="menuitem"]'));
const item = (name: RegExp) => items().find((i) => name.test(i.textContent ?? ""))!;

beforeEach(() => {
  h.leads = [lead()];
  h.roles = ["owner"];
  h.running = false;
  h.start.mockClear();
  h.upserts.length = 0;
});
afterEach(cleanup);

describe("P12: header of Leads", () => {
  it("with leads to qualify: «Más acciones», «Calificar con IA» and «Nuevo lead»", () => {
    show();
    expect(headerNames()).toEqual(["Más acciones", "Calificar con IA (1)", "Nuevo lead"]);
    expect(screen.queryByRole("button", { name: "Ajustes de leads" })).toBeNull();
  });

  it("with nothing to qualify the outline is «Subir CSV»", () => {
    h.leads = [lead({ qualified_at: new Date().toISOString() })];
    show();
    expect(headerNames()).toEqual(["Más acciones", "Subir CSV", "Nuevo lead"]);
  });

  it("on a phone: one row, primary on the left, the outline inside the menu", () => {
    show();
    expect(header().className).toContain("max-md:w-full");
    const row = header().firstElementChild!;
    expect(row.className).toContain("md:contents");
    expect(screen.getByRole("button", { name: "Calificar con IA (1)" }).className).toContain(
      "max-md:hidden",
    );
    expect(screen.getByRole("button", { name: "Nuevo lead" }).parentElement!.className).toContain(
      "order-first",
    );
    const more = screen.getByRole("button", { name: "Más acciones" });
    expect(more.className).not.toContain("border-input");
    expect(more.querySelector("svg.lucide-chevron-down")).toBeTruthy();
    openMenu();
    expect(item(/^Calificar con IA/).className).toContain("md:hidden");
  });

  it("the menu lists the rest; with leads to qualify «Subir CSV» is there at every width", async () => {
    show();
    openMenu();
    await waitFor(() => expect(item(/^Completar solo/)).toBeTruthy());
    expect(items().map((i) => i.textContent)).toEqual([
      "Calificar con IA (1)",
      "Subir CSV",
      "Entrada de leads",
      "Pesos de la calificación",
      "Plazos por etapa",
      "Completar solo · Activo",
    ]);
    expect(item(/^Subir CSV/)).toHaveAttribute("href", "/leads/entrada");
    expect(item(/^Subir CSV/)).toHaveAttribute("hash", "subir-csv");
    expect(item(/^Subir CSV/).className).not.toContain("md:hidden");
    expect(item(/^Entrada de leads/)).toHaveAttribute("href", "/leads/entrada");
  });

  it("with «Subir CSV» in the header, the menu repeats it only on a phone", () => {
    h.leads = [lead({ qualified_at: new Date().toISOString() })];
    show();
    expect(screen.getByRole("link", { name: "Subir CSV" }).parentElement!.className).toContain(
      "max-md:hidden",
    );
    openMenu();
    expect(item(/^Subir CSV/).className).toContain("md:hidden");
    expect(item(/^Calificar/)).toBeUndefined();
  });

  it("qualifying from the menu starts the same run as the button", () => {
    show();
    openMenu();
    fireEvent.click(item(/^Calificar con IA/));
    fireEvent.click(screen.getByRole("button", { name: "Calificar con IA (1)" }));
    expect(h.start.mock.calls).toEqual([[{}], [{}]]);
  });

  it("while it runs, the button and the menu item are disabled", () => {
    h.running = true;
    show();
    expect(screen.getByRole("button", { name: "Calificando en segundo plano…" })).toBeDisabled();
    openMenu();
    expect(item(/^Calificando/)).toHaveAttribute("data-disabled");
  });

  it("the weights and the deadlines open their dialogs from the menu", () => {
    show();
    openMenu();
    fireEvent.click(item(/^Pesos/));
    expect(screen.getByRole("dialog", { name: "¿Cómo se califica un lead?" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    openMenu();
    fireEvent.click(item(/^Plazos/));
    expect(screen.getByRole("dialog", { name: "¿Cuándo va con retraso un lead?" })).toBeTruthy();
  });

  it("«Completar solo» switches from the menu; Marketing sees it disabled", async () => {
    show();
    openMenu();
    await waitFor(() => expect(item(/^Completar solo/)).toBeTruthy());
    expect(item(/^Completar solo/)).toHaveAttribute("aria-checked", "true");
    fireEvent.click(item(/^Completar solo/));
    await waitFor(() => expect(h.upserts).toHaveLength(1));
    expect(h.upserts[0]).toMatchObject({ org_id: "o1", auto_enrich: false });
    cleanup();
    h.roles = ["marketing"];
    show();
    openMenu();
    await waitFor(() => expect(item(/^Completar solo/)).toBeTruthy());
    expect(item(/^Completar solo/)).toHaveAttribute("data-disabled");
    // A disabled item takes no pointer and a phone has no hover: the reason is written in it.
    expect(item(/^Completar solo/).textContent).toContain(
      "Solo Owner o Sales Leader pueden cambiarlo.",
    );
  });

  it.each([
    ["with leads to qualify", null],
    ["with nothing to qualify", new Date().toISOString()],
  ])("%s, none of the three header buttons carries an icon but the menu chevron", (_, at) => {
    h.leads = [lead({ qualified_at: at })];
    show();
    const icons = header().querySelectorAll("svg");
    expect(icons).toHaveLength(1);
    expect(icons[0]!.getAttribute("class")).toContain("lucide-chevron-down");
  });

  it("with no leads: no outline in the header and no upload or qualification in the menu", () => {
    h.leads = [];
    show();
    expect(headerNames()).toEqual(["Más acciones", "Nuevo lead"]);
    openMenu();
    expect(item(/^Subir CSV/)).toBeUndefined();
    expect(item(/^Calificar/)).toBeUndefined();
    expect(item(/^Entrada de leads/)).toBeTruthy();
  });
});
