// specs/bucle-visible D10, T21 (E1, E2, E3, E13): the line of Inicio for Owner and Sales Leader. Fictional data.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeWeekLine } from "@/lib/strategy-weekly.functions";

const h = vi.hoisted(() => ({
  roles: ["owner"],
  read: vi.fn(),
}));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: h.roles, currentOrg: { org_id: "o1" } } }),
}));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: () => h.read,
}));
vi.mock("@/lib/strategy-weekly.functions", () => ({ strategyWeekLine: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    search,
    hash,
    children,
    ...p
  }: {
    to: string;
    search?: { item: string };
    hash?: string;
    children: React.ReactNode;
  }) => (
    <a
      href={`${to}${search ? `?item=${encodeURIComponent(search.item)}` : ""}${hash ? `#${hash}` : ""}`}
      {...p}
    >
      {children}
    </a>
  ),
}));

import { StrategyWeekLine, ASK_OWNER } from "@/components/home/strategy-week-line";

const wrap = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <StrategyWeekLine />
    </QueryClientProvider>,
  );
const proposals: HomeWeekLine = {
  kind: "proposals",
  happened: ["Mid-market: 3 deals nuevos (+2 vs. la semana pasada)"],
  first: { key: "s:sug-1", link: "/inbox?item=s%3Asug-1", title: "Sube el win rate objetivo" },
  more: 2,
  owner: true,
};

beforeEach(() => {
  h.roles = ["owner"];
  h.read.mockReset();
});
afterEach(cleanup);

describe("Inicio: the line of the Monday review (T21)", () => {
  it("with proposals the whole row links to the first one (1 click)", async () => {
    h.read.mockResolvedValue(proposals);
    wrap();
    const link = await screen.findByRole("link");
    expect(link).toHaveAttribute("href", "/inbox?item=s%3Asug-1");
    expect(link).toHaveTextContent(
      "Esto pasó: Mid-market: 3 deals nuevos (+2 vs. la semana pasada)",
    );
    expect(link).toHaveTextContent("Proponemos: Sube el win rate objetivo · y 2 más");
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("without proposals, a quiet line with the state and no link", async () => {
    h.read.mockResolvedValue({
      kind: "status",
      status: "fresh",
      text: "La revisión del lunes no propone cambios esta semana.",
      owner: true,
    });
    wrap();
    expect(
      await screen.findByText("La revisión del lunes no propone cambios esta semana."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("at the AI cap, the Owner gets «Ver el tope» and the Sales Leader «Pídele al Owner…» (T2)", async () => {
    const cap = {
      kind: "status",
      status: "paused_cap",
      text: "La revisión de estrategia espera: se llegó al tope de IA.",
    };
    h.read.mockResolvedValue({ ...cap, owner: true });
    wrap();
    expect(await screen.findByRole("link", { name: "Ver el tope" })).toHaveAttribute(
      "href",
      "/integrations#tope-ia",
    );
    cleanup();
    h.roles = ["sales_leader"];
    h.read.mockResolvedValue({ ...cap, owner: false });
    wrap();
    expect(await screen.findByText(ASK_OWNER)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("loading shows a placeholder; a failed read shows nothing (E3)", async () => {
    h.read.mockReturnValue(new Promise(() => {}));
    wrap();
    expect(screen.getByRole("status")).toBeInTheDocument();
    cleanup();
    h.read.mockRejectedValue(new Error("x"));
    wrap();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.body.textContent).toBe("");
  });
  it("D15 (V6): a failed read is not retried behind a skeleton, even with the app's default retries", async () => {
    h.read.mockReset();
    h.read.mockRejectedValue(new Error("x"));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StrategyWeekLine />
      </QueryClientProvider>,
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("status")).toBeNull();
    expect(h.read).toHaveBeenCalledTimes(1);
  });
  it.each([["ae"], ["sdr"], ["deal_desk"]])(
    "%s sees nothing and asks nothing (E13)",
    async (role) => {
      h.roles = [role];
      wrap();
      await new Promise((r) => setTimeout(r, 30));
      expect(document.body.textContent).toBe("");
      expect(h.read).not.toHaveBeenCalled();
    },
  );
});
