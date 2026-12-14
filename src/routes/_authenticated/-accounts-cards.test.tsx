// specs/ui-amigable capa 4 (CA4, E-4.1…E-4.6): Cuentas in cards, exclusive pills, remembered Table, batch selection only
// there, header of P12. The name starts with «-» so the router ignores it. Fictional data.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TableResult } from "@/test/table-db";

const results = vi.hoisted(() => ({}) as Record<string, TableResult>);
vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("@/test/table-db")).tableDb(results),
}));
const me = vi.hoisted(() => ({ data: undefined as unknown, error: null, refetch: vi.fn() }));
// R4: «unresolved» is the first commit, before the width is known; R1: a list cut at the ceiling.
const h = vi.hoisted(() => ({ unresolved: false, truncated: false }));
vi.mock("@/hooks/use-mobile", async (orig) => {
  const real = await orig<typeof import("@/hooks/use-mobile")>();
  return {
    useIsMobile: () => (h.unresolved ? false : real.useIsMobile()),
    useMobileState: () => {
      const state = real.useMobileState?.();
      return h.unresolved ? undefined : state;
    },
  };
});
vi.mock("@/lib/fetch-all", async (orig) => {
  const real = await orig<typeof import("@/lib/fetch-all")>();
  return {
    ...real,
    fetchAll: async (...args: Parameters<typeof real.fetchAll>) => {
      const out = await real.fetchAll(...args);
      return { rows: out.rows, truncated: h.truncated || out.truncated };
    },
  };
});
vi.mock("@/hooks/use-me", () => ({
  meQuery: { queryKey: ["me"], queryFn: async () => null },
  useMe: () => me,
  useCurrency: () => ({ money: (n: number) => `${n} €`, symbol: "€", currency: "EUR" }),
}));
vi.mock("@/hooks/use-team", () => ({
  useTeam: () => ({ data: [{ user_id: "u1", name: "Ana Demo" }] }),
}));
const search = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = {
    value: {} as { filtro?: string },
    listeners,
    set(next: { filtro?: string }) {
      store.value = next;
      listeners.forEach((l) => l());
    },
  };
  return store;
});
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children, to, ...rest }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...(rest as object)}>
      {children}
    </a>
  ),
  useNavigate: () => (opts: { search?: (p: object) => { filtro?: string } }) => {
    if (opts.search) search.set(opts.search(search.value));
  },
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/orchestrator", () => ({
  IcpCompaniesButton: ({
    label,
    open,
    hideTrigger,
  }: {
    label?: string;
    open?: boolean;
    hideTrigger?: boolean;
  }) => (hideTrigger ? open ? <p>Dialogo ICP</p> : null : <button>{label}</button>),
}));
vi.mock("@/components/parallel", () => ({
  EnrichTableButton: ({ open }: { open?: boolean }) => (open ? <p>Dialogo completar</p> : null),
}));
vi.mock("@/components/account-import", () => ({ AccountImport: () => <p>Importador</p> }));
vi.mock("@/components/quick-actions", () => ({
  AccountQuickActions: () => <button>Más acciones de fila</button>,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { Route as List } from "./accounts.index";

type Acc = Record<string, unknown>;
const account = (id: string, name: string, over: Acc = {}): Acc => ({
  id,
  name,
  domain: `${id}.test`,
  owner_id: "u9",
  health: "green",
  tier: "B",
  industry: "Software",
  size: "51-200",
  country: "ES",
  deals: [],
  stakeholders: [],
  ...over,
});
const ACCOUNTS = [
  account("a1", "Norte SA", { owner_id: "u1" }),
  account("a2", "Delta SRL", { health: "red", deals: [{ amount: 1000, stage: "demo" }] }),
  account("a3", "Kappa SA", { country: null }),
];

function show() {
  const C = List.options.component as () => React.JSX.Element;
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <C />
    </QueryClientProvider>,
  );
}
const signIn = (roles: string[], id = "u1") => {
  me.data = { roles, user: { id } };
};
const names = () => [...document.querySelectorAll("[data-account-name]")].map((n) => n.textContent);
const pill = (label: RegExp) => screen.getByRole("radio", { name: label });
const ready = () => screen.findByRole("radiogroup", { name: "Filtrar cuentas" });
const width = (px: number) =>
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: px });

beforeEach(() => {
  signIn(["owner"]);
  search.value = {};
  vi.spyOn(List, "useSearch").mockImplementation((() =>
    useSyncExternalStore(
      (l) => (search.listeners.add(l), () => search.listeners.delete(l)),
      () => search.value,
    )) as never);
  for (const k of Object.keys(results)) delete results[k];
  results.accounts = { data: ACCOUNTS, error: null };
  localStorage.clear();
  h.unresolved = false;
  h.truncated = false;
  width(1440);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("cabecera (P12, P1)", () => {
  it("h1 «Tus cuentas», the headline as lede, no eyebrow repeating it", async () => {
    show();
    await ready();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Tus cuentas");
    expect(screen.getByText("1 cuenta en riesgo de 3")).toBeInTheDocument();
    expect(screen.queryByText("Cuentas", { exact: true })).toBeNull();
  });
  it("one primary «Nueva cuenta» without «+», ICP search, and the rest under «Más acciones»", async () => {
    show();
    await ready();
    expect(screen.getByRole("button", { name: "Nueva cuenta" })).toBeInTheDocument();
    expect(screen.queryByText(/\+ Nueva/)).toBeNull();
    expect(screen.getByRole("button", { name: "Nueva cuenta" }).querySelector("svg")).toBeNull();
    expect(screen.getByRole("button", { name: "Buscar empresas de tu ICP" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Importar CSV" })).toBeNull();
    expect(screen.queryByText("Completar cuentas")).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones" }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: /Reparto/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Completar cuentas" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Importar CSV" }));
    expect(await screen.findByText("Importador")).toBeInTheDocument();
  });
  it("«Completar cuentas» opens its dialog; an AE has no Reparto", async () => {
    signIn(["ae"]);
    show();
    await ready();
    fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones" }), { key: "Enter" });
    expect(screen.queryByRole("menuitem", { name: /Reparto/ })).toBeNull();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Completar cuentas" }));
    expect(screen.getByText("Dialogo completar")).toBeInTheDocument();
  });
});

describe("píldoras (E-4.2)", () => {
  it("retrying a failed read keeps the error on screen, without the loading pills over it", async () => {
    results.accounts = { data: null, error: { message: "Fallo de prueba" } };
    show();
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    results.accounts = new Promise(() => {}) as never;
    fireEvent.click(retry);
    expect(await screen.findByRole("button", { name: "Reintentando…" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filtros (cargando)" })).toBeNull();
  });
  it("while the accounts load the pills show their names, without any count (N5)", async () => {
    results.accounts = new Promise(() => {}) as never;
    show();
    const group = await screen.findByRole("group", { name: "Filtros (cargando)" });
    expect(Array.from(group.querySelectorAll("button"), (b) => b.textContent)).toEqual([
      "Todas",
      "Mías",
      "Necesitan atención",
      "Sin completar",
    ]);
    for (const b of group.querySelectorAll("button")) expect(b.disabled).toBe(true);
    expect(screen.queryByRole("radiogroup", { name: "Filtrar cuentas" })).toBeNull();
  });
  it("are one radiogroup with a count each and only one active", async () => {
    show();
    await ready();
    expect(pill(/Todas/)).toHaveTextContent("3");
    expect(pill(/Mías/)).toHaveTextContent("1");
    expect(pill(/Necesitan atención/)).toHaveTextContent("1");
    expect(pill(/Sin completar/)).toHaveTextContent("1");
    expect(screen.getAllByRole("radio", { checked: true }).map((r) => r.textContent)).toContain(
      "Todas3",
    );
  });
  it("needs attention first, then score", async () => {
    show();
    await ready();
    expect(names()[0]).toBe("Delta SRL");
  });
  it("clicking a pill writes the URL and filters", async () => {
    show();
    await ready();
    fireEvent.click(pill(/Sin completar/));
    expect(search.value).toEqual({ filtro: "sin-completar" });
    expect(names()).toEqual(["Kappa SA"]);
  });
  it("?filtro= restores the filter", async () => {
    search.value = { filtro: "atencion" };
    show();
    await ready();
    expect(names()).toEqual(["Delta SRL"]);
  });
  it("an unknown ?filtro= is «Todas», none at all leaves the default of the role", () => {
    const read = List.options.validateSearch as (s: object) => object;
    expect(read({ filtro: "xx" })).toEqual({ filtro: "todas" });
    expect(read({})).toEqual({});
    expect(read({ filtro: "mias" })).toEqual({ filtro: "mias" });
  });
  it("an empty filter is a quiet line, never an illustration", async () => {
    signIn(["owner"], "u7");
    search.value = { filtro: "mias" };
    show();
    await ready();
    expect(screen.getByText(/No tienes cuentas a tu nombre/)).toBeInTheDocument();
    expect(document.querySelector("[data-illustration]")).toBeNull();
  });
});

describe("AE and SDR (E-4.3, D13)", () => {
  it.each(["ae", "sdr"])("%s with own accounts opens «Mías»", async (role) => {
    signIn([role]);
    show();
    await ready();
    expect(pill(/Mías/)).toHaveAttribute("aria-checked", "true");
    expect(names()).toEqual(["Norte SA"]);
  });
  it("with no own account opens «Todas»", async () => {
    signIn(["ae"], "u7");
    show();
    await ready();
    expect(pill(/Todas/)).toHaveAttribute("aria-checked", "true");
    expect(names()).toHaveLength(3);
  });
  it("«Todas» can be chosen over the default", async () => {
    signIn(["ae"]);
    show();
    await ready();
    fireEvent.click(pill(/Todas/));
    expect(search.value).toEqual({ filtro: "todas" });
    expect(names()).toHaveLength(3);
  });
});

describe("Tarjetas | Tabla (E-4.1, E-4.4, E-4.5)", () => {
  it("opens in cards, with no selection anywhere", async () => {
    show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /Seleccionar/ })).toBeNull();
    expect(screen.getByRole("radio", { name: "Tarjetas" })).toHaveAttribute("aria-checked", "true");
  });
  it("a card shows initials, name, domain, health, pipeline, score and owner", async () => {
    show();
    await ready();
    const card = screen.getByText("Delta SRL").closest("li")!;
    expect(within(card).getByText("DS")).toBeInTheDocument();
    expect(within(card).getByText("a2.test")).toBeInTheDocument();
    expect(within(card).getByText("En riesgo")).toBeInTheDocument();
    expect(within(card).getByText("Pipeline")).toBeInTheDocument();
    expect(within(card).getByText("1000 €")).toBeInTheDocument();
    expect(within(card).getByText("Puntuación")).toBeInTheDocument();
    expect(within(card).getByText("sin dato")).toBeInTheDocument();
    expect(within(card).getByText(/Sin responsable|Ex-miembro/)).toBeInTheDocument();
  });
  it("Tabla is remembered after remounting and is per user", async () => {
    const first = show();
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Tabla" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    first.unmount();
    const again = show();
    expect(await screen.findByRole("table")).toBeInTheDocument();
    again.unmount();
    signIn(["owner"], "u2");
    show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("an unknown stored value, or a blocked storage, means cards", async () => {
    localStorage.setItem("nokko-view:accounts:u1", "grid");
    const r = show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
    r.unmount();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("on a phone there are always cards, no view control and no selection, and the choice is kept", async () => {
    localStorage.setItem("nokko-view:accounts:u1", "table");
    width(375);
    show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("radio", { name: "Tabla" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: /Seleccionar/ })).toBeNull();
    expect(localStorage.getItem("nokko-view:accounts:u1")).toBe("table");
  });
  it("selection lives in Tabla and is cleared on leaving it", async () => {
    show();
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Tabla" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Seleccionar Norte SA" }));
    expect(screen.getByRole("region", { name: "Selección" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Tarjetas" }));
    expect(screen.queryByRole("region", { name: "Selección" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Tabla" }));
    expect(screen.queryByRole("region", { name: "Selección" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Seleccionar Norte SA" })).not.toBeChecked();
  });
});

describe("vacíos (E-4.6)", () => {
  it("no accounts at all: the cuentas piece, the message and the one primary", async () => {
    results.accounts = { data: [], error: null };
    show();
    expect(await screen.findByText("Aún no hay cuentas")).toBeInTheDocument();
    expect(document.querySelectorAll('[data-illustration="cuentas"]')).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Nueva cuenta" })).toHaveLength(1);
    expect(screen.queryByRole("radiogroup", { name: "Filtrar cuentas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nueva cuenta" }));
    expect(screen.getByLabelText("Nombre")).toBeInTheDocument();
  });
  it("a search without results stays a quiet line", async () => {
    show();
    await ready();
    fireEvent.change(screen.getByPlaceholderText("Buscar cuenta…"), { target: { value: "zzz" } });
    expect(screen.getByText(/Ninguna cuenta coincide con «zzz»/)).toBeInTheDocument();
    expect(document.querySelector("[data-illustration]")).toBeNull();
  });
});

describe("revisión de capa 4 (D17)", () => {
  it("R1: a list cut at the ceiling says so instead of presenting totals as complete", async () => {
    h.truncated = true;
    show();
    await ready();
    expect(screen.getByText(/Mostramos las primeras 20\.000 cuentas/)).toBeInTheDocument();
    expect(screen.queryByText("1 cuenta en riesgo de 3")).toBeNull();
  });
  it("R1: a complete list has no warning", async () => {
    show();
    await ready();
    expect(screen.queryByText(/Mostramos las primeras/)).toBeNull();
  });
  it("R2: while the person loads, the list is a skeleton and never «Todas» first", async () => {
    me.data = undefined;
    show();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Filtrar cuentas" })).toBeNull();
    expect(names()).toEqual([]);
  });
  it("R3: a search with no result under another pill offers «Buscar en Todas»", async () => {
    search.value = { filtro: "mias" };
    show();
    await ready();
    fireEvent.change(screen.getByPlaceholderText("Buscar cuenta…"), { target: { value: "delta" } });
    expect(screen.getByText(/el filtro «Mías» puede estar ocultándola/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Buscar en Todas" }));
    expect(search.value).toEqual({ filtro: "todas" });
    expect(names()).toEqual(["Delta SRL"]);
  });
  it("R3: under «Todas» there is no such offer", async () => {
    show();
    await ready();
    fireEvent.change(screen.getByPlaceholderText("Buscar cuenta…"), { target: { value: "zzz" } });
    expect(screen.queryByRole("button", { name: "Buscar en Todas" })).toBeNull();
  });
  it("R4: the stored table is not drawn until the width is known", async () => {
    localStorage.setItem("nokko-view:accounts:u1", "table");
    h.unresolved = true;
    show();
    await ready();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("radio", { name: "Tabla" })).toBeNull();
  });
  it("V1: on a phone «Buscar empresas de tu ICP» lives in the menu, one row of primary and menu", async () => {
    width(375);
    show();
    await ready();
    expect(screen.queryByRole("button", { name: "Buscar empresas de tu ICP" })).toBeNull();
    const primary = screen.getByRole("button", { name: "Nueva cuenta" });
    const more = screen.getByRole("button", { name: "Más acciones" });
    expect(more.querySelector("svg.lucide-chevron-down")).toBeTruthy();
    expect(primary.parentElement).toBe(more.parentElement);
    expect(primary.parentElement!.className).toContain("justify-between");
    expect(primary.className).toContain("order-first");
    fireEvent.keyDown(more, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Buscar empresas de tu ICP" }));
    expect(screen.getByText("Dialogo ICP")).toBeInTheDocument();
  });
  it("V1: from md up it stays a button and is not repeated in the menu", async () => {
    show();
    await ready();
    fireEvent.keyDown(screen.getByRole("button", { name: "Más acciones" }), { key: "Enter" });
    await screen.findByRole("menuitem", { name: "Importar CSV" });
    expect(screen.queryByRole("menuitem", { name: "Buscar empresas de tu ICP" })).toBeNull();
  });
  it("V3: in the table the score is a plain tabular figure, or «sin dato»", async () => {
    show();
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Tabla" }));
    const cell = screen.getByRole("row", { name: /Delta SRL/ }).querySelectorAll("td")[2]!;
    expect(cell.textContent).toBe("sin dato");
    expect(cell.querySelector(".font-mono")).toBeNull();
    expect(cell.className).toContain("tabular-nums");
  });
  it("V7: «Mías» with nothing says to choose «Todas», without a loose rule", async () => {
    signIn(["owner"], "u7");
    search.value = { filtro: "mias" };
    show();
    await ready();
    const line = screen.getByText(/Elige «Todas» para ver las de la empresa\./);
    expect(line.className).not.toContain("border-t");
  });
});
