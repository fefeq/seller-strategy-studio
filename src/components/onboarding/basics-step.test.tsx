// specs/onboarding-v3 CA1–CA4 and specs/ui-amigable capa 5 (P20, CA5, E-5.1 to E-5.5): «Lo básico» one question at a
// time. The maturity moves on by itself, Atrás and «Cambiar» go back, the focus lands on each question's h1, reduced
// motion has no displacement, «Leer mi web» leads to «¿Está bien así?», and the AI is asked once on entering with a web
// plus once per click (S8). The prefill server function is a mock: no AI, no network. Fictitious data.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prefill = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => prefill }));
vi.mock("@/lib/onboarding.functions", () => ({ prefillBasics: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { BasicsStep } from "./basics-step";
import { EMPTY_BASICS, type Basics } from "@/lib/onboarding-basics";

const realMatchMedia = window.matchMedia;
function reduceMotion(on: boolean) {
  window.matchMedia = ((query: string) => ({
    ...realMatchMedia(query),
    matches: on && query.includes("prefers-reduced-motion"),
  })) as typeof window.matchMedia;
}

beforeEach(() => reduceMotion(true));
afterEach(() => {
  cleanup();
  prefill.mockReset();
  window.matchMedia = realMatchMedia;
  vi.useRealTimers();
});

const answered: Basics = {
  maturity: "sensing",
  sells: "Software de nómina",
  buyer: "Pymes de servicios",
  how: "Demo por videollamada",
};

function show(initial: Basics, opts: { website?: string; ai?: boolean } = {}) {
  const onNext = vi.fn();
  const onSave = vi.fn(async (_b: Basics) => true);
  const onDocsFirst = vi.fn();
  render(
    <BasicsStep
      initial={initial}
      website={opts.website ?? ""}
      ai={{ ok: opts.ai ?? true, reason: opts.ai === false ? "Sin clave de IA." : null }}
      onSave={onSave}
      onNext={onNext}
      onDocsFirst={onDocsFirst}
    />,
  );
  return { onNext, onSave, onDocsFirst };
}

const heading = (name: string) => screen.getByRole("heading", { level: 1, name });
const field = () => screen.getByRole("textbox", { name: /^¿/ });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const go = () => fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

describe("BasicsStep (onboarding-v3, answered one at a time)", () => {
  it("CA1/CA2: without a web the three questions are answered by hand and the flow goes on", () => {
    const { onNext } = show({ ...EMPTY_BASICS, maturity: "sensing" }, { ai: false });
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    type("Software de agenda");
    go();
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    type("Clínicas dentales");
    go();
    expect(heading("¿Cómo lo vendes hoy?")).toBeInTheDocument();
    type("Con una demo");
    go();
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sí, seguir" }));
    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ sells: "Software de agenda", buyer: "Clínicas dentales" }),
    );
    expect(prefill).not.toHaveBeenCalled();
  });

  it("CA2: with the company web and AI the empty answers arrive prefilled; after the maturity, «¿Está bien así?»", async () => {
    prefill.mockResolvedValue({ sells: "Software", buyer: "Agencias", how: "Prueba gratis" });
    show(EMPTY_BASICS, { website: "acme-demo.example" });
    expect(prefill).toHaveBeenCalledWith({ data: { url: "acme-demo.example", text: "" } });
    await waitFor(() => expect(prefill).toHaveBeenCalledTimes(1));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /^Intuyo/ }));
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(screen.getByText("Agencias")).toBeInTheDocument();
    expect(screen.getByText(/Las leímos de tu web/)).toBeInTheDocument();
  });

  it("CA3: «Empiezo» explains each question; «Documentado» is offered its material first and «Subir mis archivos»", () => {
    show({ ...EMPTY_BASICS, maturity: "starting", sells: "Software" }, { ai: false });
    expect(screen.getByText(/Esto será tu ICP/)).toBeInTheDocument();
    expect(screen.getByText(/^Ejemplo: /)).toBeInTheDocument();
    cleanup();
    const { onDocsFirst } = show({ ...EMPTY_BASICS, maturity: "documented" }, { ai: false });
    expect(screen.getByRole("region", { name: "Tu material primero" })).toBeInTheDocument();
    expect(screen.queryByText(/Esto será tu ICP/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Subir mis archivos" }));
    expect(onDocsFirst).toHaveBeenCalled();
  });
});

describe("P20 · the maturity (E-5.1)", () => {
  it("«¿Dónde estás hoy?» opens first, has no Atrás nor Continuar, and a tap saves and moves on by itself", () => {
    const { onSave } = show(EMPTY_BASICS);
    expect(heading("¿Dónde estás hoy?")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Atrás" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Intuyo/ }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ maturity: "sensing" }));
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
  });

  it("with motion allowed the chosen card shows its ✓ for 150 ms before moving on", () => {
    reduceMotion(false);
    vi.useFakeTimers();
    show(EMPTY_BASICS);
    fireEvent.click(screen.getByRole("button", { name: /^Empiezo/ }));
    expect(screen.getByRole("button", { name: /^Empiezo/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(heading("¿Dónde estás hoy?")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(150));
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
  });

  it("the focus goes to the h1 of each new question", () => {
    show(EMPTY_BASICS);
    fireEvent.click(screen.getByRole("button", { name: /^Intuyo/ }));
    expect(document.activeElement).toBe(heading("¿Qué vendes?"));
    type("Software de nómina");
    go();
    expect(document.activeElement).toBe(heading("¿A quién se lo vendes?"));
    fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
    expect(document.activeElement).toBe(heading("¿Qué vendes?"));
  });

  it("the first screen does not steal the focus on entering", () => {
    show(EMPTY_BASICS);
    expect(document.activeElement).toBe(document.body);
  });
});

describe("P20 · reduce motion (CA5)", () => {
  const motionClasses = () =>
    (document.querySelector("[data-question]")?.className ?? "")
      .split(/\s+/)
      .filter((c) => /animate|slide-in|fade-in|duration/.test(c));

  it("the next question enters from the right and Atrás from the left, only under motion-safe", () => {
    reduceMotion(false);
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    type("Pymes");
    go();
    expect(motionClasses()).toContain("motion-safe:slide-in-from-right-8");
    fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
    expect(motionClasses()).toContain("motion-safe:slide-in-from-left-8");
    for (const c of motionClasses()) expect(c.startsWith("motion-safe:")).toBe(true);
  });

  it("with «reducir movimiento» the maturity moves on at once, without a timer", () => {
    vi.useFakeTimers();
    show(EMPTY_BASICS);
    fireEvent.click(screen.getByRole("button", { name: /^Documentado/ }));
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("P20 · questions, Atrás, ✓ Cambiar and saving (E-5.2, E8)", () => {
  it("previous answers stay as ✓ lines; «Cambiar» opens that question with its text and Continuar comes back", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    expect(screen.getByText("Lo básico · pregunta 2 de 3")).toBeInTheDocument();
    const done = screen.getByRole("list", { name: "Lo que ya respondiste" });
    expect(done).toHaveTextContent("Software de nómina");
    expect(done).toHaveTextContent("Intuyo");
    fireEvent.click(screen.getByRole("button", { name: "Cambiar ¿Qué vendes?" }));
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
    expect(field()).toHaveValue("Software de nómina");
    type("Software de nómina para pymes");
    go();
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
  });

  it("saves on leaving the field and on Continuar; Atrás keeps what was written", () => {
    const { onSave } = show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    type("Pymes de servicios");
    fireEvent.blur(field());
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ buyer: "Pymes de servicios" }),
    );
    onSave.mockClear();
    go();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ buyer: "Pymes de servicios" }));
    expect(heading("¿Cómo lo vendes hoy?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atrás" }));
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    expect(field()).toHaveValue("Pymes de servicios");
  });

  it("«Con una frase basta» and the fixed line «Se guarda solo. Puedes seguir después» are on every question", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing" });
    expect(screen.getByText("Con una frase basta.")).toBeInTheDocument();
    expect(screen.getByText("Se guarda solo. Puedes seguir después.")).toBeInTheDocument();
  });

  it("E-5.5: taking it up again opens the first unanswered question with the previous ones ✓", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina", buyer: "Pymes" });
    expect(heading("¿Cómo lo vendes hoy?")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Cambiar / })).toHaveLength(3);
  });
});

describe("«Leer mi web» and «¿Está bien así?» (E-5.3, E-5.4, E9, S8)", () => {
  it("one AI call on entering and one per click, never more; «Cambiar» opens only that row; «Sí, seguir» goes on", async () => {
    prefill.mockResolvedValueOnce({ sells: "", buyer: "", how: "" });
    const { onNext } = show(
      { ...EMPTY_BASICS, maturity: "sensing" },
      { website: "acme-demo.example" },
    );
    await waitFor(() => expect(prefill).toHaveBeenCalledTimes(1));
    await act(async () => {});
    const card = screen.getByRole("region", { name: "Leer mi web" });
    expect(card).toHaveTextContent("acme-demo.example");
    prefill.mockResolvedValueOnce({ sells: "Software de nómina", buyer: "Pymes", how: "Demo" });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Leer mi web" })));
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Cambiar / })).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar ¿A quién se lo vendes?" }));
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    type("Pymes de servicios de España");
    go();
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sí, seguir" }));
    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        sells: "Software de nómina",
        buyer: "Pymes de servicios de España",
      }),
    );
    expect(prefill).toHaveBeenCalledTimes(2);
  });

  it("with answers already written nothing is read on entering, and a mounted summary never reads", () => {
    show(answered, { website: "acme-demo.example" });
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(prefill).not.toHaveBeenCalled();
  });

  it("a failed reading says why and offers to retry, keeping what was written", async () => {
    show(
      { ...EMPTY_BASICS, maturity: "sensing", sells: "Software" },
      { website: "acme-demo.example" },
    );
    type("Software de nómina");
    prefill.mockRejectedValueOnce(new Error("No pudimos leer tu web ahora."));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Leer mi web" })));
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos leer tu web ahora.");
    expect(field()).toHaveValue("Software de nómina");
    prefill.mockResolvedValueOnce({ sells: "", buyer: "Pymes", how: "Demo" });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Reintentar" })));
    expect(prefill).toHaveBeenCalledTimes(2);
  });

  it("without a web there is no reading card; with the AI off the card says why and does not read", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing" });
    expect(screen.queryByRole("region", { name: "Leer mi web" })).toBeNull();
    cleanup();
    show({ ...EMPTY_BASICS, maturity: "sensing" }, { website: "acme-demo.example", ai: false });
    expect(screen.getByText("Sin clave de IA.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leer mi web" })).toBeDisabled();
  });

  it("the summary is never an edit form: answers as text, «Sí, seguir» the only primary", () => {
    show(answered);
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Pymes de servicios")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Atrás" })).toBeInTheDocument();
  });
});

describe("one entry (D1, CA4)", () => {
  it("the separate 15-minute fast path is gone: Exprés is a depth of the same flow", () => {
    expect(existsSync("src/components/onboarding/fast-path.tsx")).toBe(false);
    const route = readFileSync("src/routes/_authenticated/onboarding.tsx", "utf8");
    expect(route).not.toContain("FastPath");
    expect(route).not.toContain("Ruta rápida");
    expect(readFileSync("src/components/onboarding/steps.tsx", "utf8")).toContain("La ruta rápida");
  });
});
