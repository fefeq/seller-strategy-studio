// specs/ui-amigable capa 5 (CA5, P20, E-5.5 to E-5.7, D13, S8): the new frame of the Puesta en marcha — a bar of 7
// segments that only opens reachable steps, the header piece, «Seguir después» to Inicio — and the step saved by «Lo
// básico». useMe/useOnboarding are replaced and the prefill server function is a mock (no AI, no network). The name
// starts with «-» so the router ignores it. Fictitious data.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onboardingProgress } from "@/lib/onboarding";

const state = vi.hoisted(() => ({
  save: vi.fn(async (_p: Record<string, unknown>) => true),
  prefill: vi.fn(async (_a: unknown) => ({ sells: "", buyer: "", how: "" })),
  session: null as Record<string, unknown> | null,
  website: "",
}));

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { roles: ["owner"], user: { id: "user-ana" }, currentOrg: { website: state.website } },
  }),
  useCurrency: () => ({ money: (n: number) => String(n), symbol: "EUR" }),
}));
vi.mock("@/components/confirm-dialog", () => ({ askConfirm: async () => false }));
vi.mock("@/hooks/use-onboarding", () => ({
  useOnboarding: () => ({
    data: state.session,
    isLoading: false,
    save: state.save,
    basics: state.session?.basics ?? null,
  }),
  asJson: (v: unknown) => v,
}));
vi.mock("@/hooks/use-business-lines", () => ({
  useBusinessLines: () => ({
    data: [],
    isLoading: false,
    error: null,
    ports: {},
    refresh: vi.fn(),
  }),
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: () => state.prefill,
}));
vi.mock("@/components/onboarding/blocks", () => ({ BlocksStep: () => null }));
vi.mock("@tanstack/react-query", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({
    data: { status: "done", step: null, error: null, input: { depth: "express" } },
  }),
}));
vi.mock("@/lib/background.functions", () => ({ startBackgroundJob: vi.fn() }));
vi.mock("@/components/drive", () => ({ DriveSetupButton: () => null, DriveRefButton: () => null }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({
    children,
    to,
    className,
  }: {
    children: React.ReactNode;
    to: string;
    className?: string;
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

import { Route } from "./onboarding";

const Onboarding = Route.options.component as () => React.JSX.Element;
const basics = { maturity: "sensing", sells: "Software de nómina", buyer: "Pymes", how: "Demo" };
const session = (patch: Record<string, unknown>) => ({
  depth: "express",
  proposal: null,
  read_job_id: null,
  diagnosis: null,
  completed_at: null,
  ...patch,
});

const realMatchMedia = window.matchMedia;
beforeEach(() => {
  state.save.mockClear();
  state.prefill.mockClear();
  state.website = "";
  window.matchMedia = ((q: string) => ({
    ...realMatchMedia(q),
    matches: q.includes("prefers-reduced-motion"),
  })) as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  window.matchMedia = realMatchMedia;
  window.history.replaceState(null, "", "/");
});

describe("the frame (P20, E-5.6)", () => {
  it("a bar of 7 segments: reachable ones open, the rest are disabled, the current one is marked", () => {
    state.session = session({ step: "sources", basics });
    render(<Onboarding />);
    const bar = screen.getByRole("navigation", { name: "Pasos de la puesta en marcha" });
    const steps = within(bar).getAllByRole("button");
    expect(steps.map((b) => b.textContent)).toEqual([
      "1. Lo básico",
      "2. Profundidad",
      "3. Tus fuentes",
      "4. Lectura",
      "5. Líneas de negocio",
      "6. Revisión",
      "7. El pipeline que necesitas",
    ]);
    expect(steps.map((b) => (b as HTMLButtonElement).disabled)).toEqual([
      false,
      false,
      false,
      true,
      false,
      true,
      true,
    ]);
    expect(steps[2]).toHaveAttribute("aria-current", "step");
    expect(steps.filter((b) => b.hasAttribute("aria-current"))).toHaveLength(1);
    fireEvent.click(steps[0]!);
    expect(state.save).toHaveBeenCalledWith({ step: "basics" });
  });

  it("steps 2–7 keep their content inside the new frame: «Paso N de 7», the guide piece, «Seguir después» to Inicio", () => {
    state.session = session({ step: "depth", basics });
    render(<Onboarding />);
    expect(screen.getByText("Paso 2 de 7 · Profundidad")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "¿Cuánto quieres que lea Nokko?" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /Exprés/ })).toBeInTheDocument();
    expect(
      document.querySelector("[data-onboarding-piece] svg[aria-hidden='true']"),
    ).not.toBeNull();
    expect(screen.getByRole("link", { name: "Seguir después" })).toHaveAttribute("href", "/home");
  });

  it("«Lo básico» shows its own meta line, the piece and the question as the only h1", () => {
    state.session = session({ step: "basics", basics: { ...basics, buyer: "", how: "" } });
    render(<Onboarding />);
    expect(screen.getByText("Lo básico · pregunta 2 de 3")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "¿A quién se lo vendes?",
    ]);
    expect(
      document.querySelector("[data-onboarding-piece] svg[aria-hidden='true']"),
    ).not.toBeNull();
    expect(screen.getByRole("link", { name: "Seguir después" })).toHaveAttribute("href", "/home");
  });
});

describe("capa 5 fixes · Varo and the frame (V1, V2, V3, V7, R7)", () => {
  it("V1: other ways live at the foot, never above the question: «Prefiero otra forma» next to «Seguir después»", () => {
    state.session = session({ step: "basics", basics: { ...basics, buyer: "", how: "" } });
    render(<Onboarding />);
    expect(screen.queryByRole("navigation", { name: "Vistas de la puesta en marcha" })).toBeNull();
    const other = screen.getByRole("link", { name: "Prefiero otra forma" });
    expect(other).toHaveAttribute("href", "/onboarding/completar");
    const later = screen.getByRole("link", { name: "Seguir después" });
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(other.parentElement).toBe(later.parentElement);
  });

  it("V2: steps 2–7 share the 640 px centred column of «Lo básico» (no side jump)", () => {
    state.session = session({ step: "basics", basics: { ...basics, buyer: "", how: "" } });
    render(<Onboarding />);
    const column = () =>
      screen
        .getByRole("navigation", { name: "Pasos de la puesta en marcha" })
        .closest("[data-onboarding-column]");
    expect(column()).toHaveClass("mx-auto", "max-w-[640px]");
    cleanup();
    state.session = session({ step: "depth", basics });
    render(<Onboarding />);
    expect(column()).toHaveClass("mx-auto", "max-w-[640px]");
    expect(
      screen.getByRole("heading", { level: 1 }).closest("[data-onboarding-column]"),
    ).toHaveClass("mx-auto", "max-w-[640px]");
  });

  it("V3: a pending segment of the bar is hairline-firm in dark mode", () => {
    state.session = session({ step: "depth", basics });
    render(<Onboarding />);
    const bar = screen.getByRole("navigation", { name: "Pasos de la puesta en marcha" });
    const pills = within(bar)
      .getAllByRole("button")
      .map((b) => b.querySelector("[aria-hidden='true']")!);
    expect(pills[1]).toHaveClass("bg-accent-brand");
    expect(pills[4]).toHaveClass("bg-paper-sunk", "dark:bg-hairline-firm");
  });

  it("V7: steps 2–7 have their h1 and a lede right under it, as in «Lo básico»", () => {
    state.session = session({ step: "depth", basics });
    render(<Onboarding />);
    const h1 = screen.getByRole("heading", { level: 1, name: "¿Cuánto quieres que lea Nokko?" });
    const lede = h1.nextElementSibling;
    expect(lede).toHaveClass("lede", "mt-2");
  });

  it("D19: each step names itself in plain words in its h1 (P1)", () => {
    const title = (step: string) => {
      cleanup();
      state.session = session({ step, basics });
      render(<Onboarding />);
      return screen.getByRole("heading", { level: 1 }).textContent;
    };
    expect(title("depth")).toBe("¿Cuánto quieres que lea Nokko?");
    expect(title("sources")).toBe("Dale tus fuentes a Nokko");
  });

  it("R7: moving to another step puts the focus on its h1; entering the page does not steal it", () => {
    state.session = session({ step: "depth", basics });
    const { rerender } = render(<Onboarding />);
    expect(document.activeElement).toBe(document.body);
    state.session = session({ step: "sources", basics });
    rerender(<Onboarding />);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
  });
});

describe("«te faltan N de 7» stays coherent with Inicio (D13: only closed steps count)", () => {
  it("an answered question saves the answers but not the step: still 7 of 7 left, as on Inicio", () => {
    state.session = session({ step: "basics", basics: { ...basics, buyer: "", how: "" } });
    render(<Onboarding />);
    fireEvent.change(screen.getByRole("textbox", { name: /^¿/ }), { target: { value: "Pymes" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(state.save).toHaveBeenCalledTimes(1);
    expect(state.save.mock.calls[0]![0]).not.toHaveProperty("step");
    expect(onboardingProgress({ step: "basics", completed_at: null }, 10)?.left).toBe(7);
  });

  it("«Sí, seguir» closes «Lo básico»: step depth, 6 left", () => {
    state.session = session({ step: "basics", basics });
    render(<Onboarding />);
    fireEvent.click(screen.getByRole("button", { name: "Sí, seguir" }));
    expect(state.save).toHaveBeenCalledWith({ basics, step: "depth" });
    expect(onboardingProgress({ step: "depth", completed_at: null }, 10)?.left).toBe(6);
  });
});

describe("reload and back (E-5.7, S8)", () => {
  it("after «Sí, seguir» a reload opens «Profundidad», not «¿Está bien así?», and reads no web", () => {
    state.website = "acme-demo.example";
    state.session = session({ step: "depth", basics });
    render(<Onboarding />);
    expect(screen.queryByRole("heading", { name: "¿Está bien así?" })).toBeNull();
    expect(screen.getByText("Paso 2 de 7 · Profundidad")).toBeInTheDocument();
    expect(state.prefill).not.toHaveBeenCalled();
  });

  it("a reload in the middle reopens the first unanswered question and never resets the maturity", () => {
    state.session = session({ step: "basics", basics: { ...basics, how: "" } });
    render(<Onboarding />);
    expect(screen.getByRole("heading", { level: 1, name: "¿Cómo lo vendes hoy?" })).toBeTruthy();
    expect(state.save).not.toHaveBeenCalled();
  });

  it("entering with a web and no answers asks the AI exactly once (S8)", async () => {
    state.website = "acme-demo.example";
    state.session = session({
      step: "basics",
      basics: { maturity: null, sells: "", buyer: "", how: "" },
    });
    render(<Onboarding />);
    await waitFor(() => expect(state.prefill).toHaveBeenCalledTimes(1));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /^Intuyo/ }));
    await act(async () => {});
    expect(state.prefill).toHaveBeenCalledTimes(1);
  });
});
