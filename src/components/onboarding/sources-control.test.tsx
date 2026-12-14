// specs/ui-amigable D19 (V8, V9): «Tus fuentes» picks files with its own control in Spanish (never the browser's
// native field), the aside says «Costo» and every row of it lines up. Fictional files.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), uploads: [] as string[] }));

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      user: { id: "user-1" },
      currentOrg: { org_id: "org-1", website: "" },
      roles: ["owner"],
    },
  }),
}));
// Uploads go straight to the private bucket (Fase 1); here every upload succeeds and is recorded.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: async (path: string) => (state.uploads.push(path), { error: null }),
        remove: async () => ({ error: null }),
      }),
    },
  },
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
// The Drive picker hands back { id, name }; a button per fictitious document stands in for it.
vi.mock("@/components/drive", () => ({
  DriveSetupButton: () => null,
  DriveRefButton: ({
    onPick,
    className,
  }: {
    onPick: (f: { id: string; name: string }) => void;
    className?: string;
  }) => (
    <>
      <span data-testid="drive-class">{className}</span>
      <button onClick={() => onPick({ id: "drv-1", name: "brief" })}>drive-1</button>
      <button onClick={() => onPick({ id: "drv-2", name: "brief" })}>drive-2</button>
    </>
  ),
}));
vi.mock("@/lib/background.functions", () => ({ startBackgroundJob: vi.fn() }));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: (m: string) => state.error(m),
    info: (m: string) => state.info(m),
  },
}));

import { startBackgroundJob } from "@/lib/background.functions";
import { MAX_SOURCES } from "@/lib/onboarding-files-limit";
import { SourcesStep } from "./sources";

const pdf = (name: string) => new File(["%PDF-1.4 prueba"], name, { type: "application/pdf" });
const input = () => document.getElementById("ob-files") as HTMLInputElement;
const add = (...files: File[]) => fireEvent.change(input(), { target: { files } });
const aside = () => screen.getByRole("list", { name: "Fuentes añadidas" });

beforeEach(() => {
  state.error.mockReset();
  state.info.mockReset();
  state.uploads.length = 0;
});
afterEach(cleanup);

describe("SourcesStep: own file control in Spanish", () => {
  it("the native field is hidden and out of the tab order; a pill button opens it", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    expect(input().className.split(" ")).toContain("hidden");
    expect(input().tabIndex).toBe(-1);
    const open = vi.spyOn(input(), "click").mockImplementation(() => {});
    const button = screen.getByRole("button", { name: "Elegir archivos" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.className).toContain("rounded-full");
    expect(button.getAttribute("aria-describedby")).toBe("ob-files-help");
    fireEvent.click(button);
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Ningún archivo elegido")).toBeTruthy();
  });

  it("says the names of the chosen files next to the button, and forgets a removed one", async () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    add(pdf("plan.pdf"), pdf("deck.pdf"));
    const names = await screen.findByTestId("ob-files-names");
    await waitFor(() => expect(names.textContent).toBe("plan.pdf, deck.pdf"));
    await waitFor(() => expect(within(aside()).getAllByText("lista")).toHaveLength(2));
    fireEvent.click(within(aside()).getAllByRole("button", { name: "Quitar" })[0]!);
    await waitFor(() => expect(names.textContent).toBe("deck.pdf"));
  });

  it("the aside says «Costo», never «Coste»", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    expect(screen.getByText("Costo aproximado")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/coste/i);
  });

  it("every row of the aside has the same two columns: name over state, «Quitar» at the right edge", async () => {
    render(<SourcesStep depth="express" notes="Vendo software" onStarted={() => {}} />);
    fireEvent.change(screen.getByLabelText("O pega lo que tengas"), { target: { value: "hola" } });
    add(pdf("plan.pdf"));
    await waitFor(() => expect(within(aside()).getByText("lista")).toBeTruthy());
    const rows = within(aside()).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      // Two columns only: the aside is 188 px wide at 1440, a third one crushed the name letter by letter.
      expect(row.className).toContain("grid-cols-[minmax(0,1fr)_auto]");
      expect(row.className).toContain("items-center");
      expect(row.children).toHaveLength(2);
      // «Quitar» ends where the aside ends: no padding of the button on that side (N6).
      expect(row.children[1]!.className).toContain("[&_button]:pr-0");
      expect(row.firstElementChild!.children).toHaveLength(2);
      // The name takes the whole width; «Quitar» shares the line of the state.
      expect(row.firstElementChild!.firstElementChild!.className).toContain("col-span-2");
    }
  });
});

describe("SourcesStep: the narrow aside and the two file buttons (D19, V3, V4, V5)", () => {
  const row = (text: string) => within(aside()).getByText(text).closest("li")!;

  it("shows the web as its domain with a globe, without «Web ·» nor the protocol", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    fireEvent.change(screen.getByLabelText("Web, blog o LinkedIn de la empresa"), {
      target: { value: "https://demo-gtm.example/" },
    });
    const web = row("demo-gtm.example");
    expect(web.querySelector("svg.lucide-globe")).toBeTruthy();
    expect(web.textContent).not.toMatch(/Web ·|https/);
  });

  it("a file name stays in one line, cut with its whole name in the title", async () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    const long = "plan-de-negocio-con-un-nombre-muy-largo.pdf";
    add(pdf(long));
    await waitFor(() => expect(within(aside()).getByText("lista")).toBeTruthy());
    const name = within(aside()).getByText(long);
    expect(name.closest("[title]")!.getAttribute("title")).toBe(long);
    expect(name.closest("[title]")!.className).toContain("truncate");
  });

  it("the cost is one sentence in one size", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    const label = screen.getByText("Costo aproximado");
    expect(label.className).not.toContain("text-xs");
  });

  it("«pendiente» and «lista» differ by the colour of their dot, next to the word", async () => {
    render(<SourcesStep depth="express" notes="Vendo software" onStarted={() => {}} />);
    add(pdf("plan.pdf"));
    await waitFor(() => expect(within(aside()).getByText("lista")).toBeTruthy());
    const dot = (word: string) =>
      within(aside()).getByText(word).closest("p")!.querySelector("[data-state-dot]")!;
    expect(dot("lista").className).toContain("bg-state-ok");
    expect(dot("pendiente").className).toContain("bg-ink-faint");
  });

  it("both buttons are outline of the same size, one row from md and full width on a phone", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    const choose = screen.getByRole("button", { name: "Elegir archivos" });
    expect(choose.className).toContain("max-md:w-full");
    expect(screen.getByTestId("drive-class").textContent).toContain("max-md:w-full");
    expect(choose.parentElement!.className).toContain("md:flex-row");
    // The names go under the row, in small text.
    const names = screen.getByTestId("ob-files-names");
    expect(names.className).toContain("text-xs");
    expect(choose.parentElement!.contains(names)).toBe(false);
  });
});
