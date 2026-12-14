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
  window.history.replaceState(null, "", "/");
});

const answered: Basics = {
  maturity: "sensing",
  sells: "Software de nómina",
  buyer: "Pymes de servicios",
  how: "Demo por videollamada",
};

function show(
  initial: Basics,
  opts: {
    website?: string;
    ai?: boolean;
    onSave?: (b: Basics) => Promise<boolean>;
    onSaveWebsite?: (url: string) => Promise<boolean>;
  } = {},
) {
  const onNext = vi.fn();
  const onSave = vi.fn(opts.onSave ?? (async (_b: Basics) => true));
  const onDocsFirst = vi.fn();
  render(
    <BasicsStep
      initial={initial}
      website={opts.website ?? ""}
      ai={{ ok: opts.ai ?? true, reason: opts.ai === false ? "Sin clave de IA." : null }}
      onSave={onSave}
      onSaveWebsite={opts.onSaveWebsite}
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
    // V5: the summary names the real source of the answers.
    expect(
      screen.getByText("Las leímos de acme-demo.example. Cambia lo que no esté bien."),
    ).toBeInTheDocument();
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

  it("saves on leaving the field and on Continuar; Atrás keeps what was written", async () => {
    const { onSave } = show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    type("Pymes de servicios");
    fireEvent.blur(field());
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ buyer: "Pymes de servicios" }),
    );
    onSave.mockClear();
    go();
    // R4: the Continuar save waits for the blur one to finish (one at a time), then goes out.
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ buyer: "Pymes de servicios" })),
    );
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

  it("without a web and without AI there is no reading card; with the AI off the card says why and does not read", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing" }, { ai: false });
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

describe("capa 5 fixes · saving (R1, R4)", () => {
  it("R1: what is written saves itself 800 ms after the last keystroke, without leaving the field", () => {
    vi.useFakeTimers();
    const { onSave } = show({ ...EMPTY_BASICS, maturity: "sensing" });
    type("Software");
    type("Software de nómina");
    act(() => vi.advanceTimersByTime(799));
    expect(onSave).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ sells: "Software de nómina" }),
    );
  });

  it("R1: leaving the page with a keystroke pending saves it at once", () => {
    vi.useFakeTimers();
    const { onSave } = show({ ...EMPTY_BASICS, maturity: "sensing" });
    type("Software de nómina");
    cleanup();
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ sells: "Software de nómina" }),
    );
  });

  it("R4: saves never overlap and the last one wins: a newer answer waits and older queued ones are dropped", async () => {
    const pending: (() => void)[] = [];
    const { onSave } = show(
      { ...EMPTY_BASICS, maturity: "sensing" },
      { onSave: () => new Promise<boolean>((ok) => pending.push(() => ok(true))) },
    );
    type("Sof");
    fireEvent.blur(field());
    type("Softw");
    fireEvent.blur(field());
    type("Software de nómina");
    fireEvent.blur(field());
    expect(onSave).toHaveBeenCalledTimes(1);
    await act(async () => pending.shift()!());
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith(
      expect.objectContaining({ sells: "Software de nómina" }),
    );
    await act(async () => pending.shift()!());
    expect(onSave).toHaveBeenCalledTimes(2);
  });
});

describe("capa 5 fixes · the automatic reading and the maturity timer (R2, R3)", () => {
  it("R2: the reading on entering runs once per company, even if «Lo básico» is mounted again", async () => {
    prefill.mockResolvedValue({ sells: "", buyer: "", how: "" });
    const { onSave } = show(EMPTY_BASICS, { website: "acme-demo.example" });
    await waitFor(() => expect(prefill).toHaveBeenCalledTimes(1));
    await act(async () => {});
    const stored = onSave.mock.calls.at(-1)![0];
    expect(stored.autoRead).toBe(true);
    cleanup();
    show(stored, { website: "acme-demo.example" });
    await act(async () => {});
    expect(prefill).toHaveBeenCalledTimes(1);
  });

  it("R2: a failed reading on entering is not silent: it says why and offers Reintentar", async () => {
    prefill.mockRejectedValueOnce(new Error("No pudimos leer tu web ahora."));
    show({ ...EMPTY_BASICS, maturity: "sensing" }, { website: "acme-demo.example" });
    await act(async () => {});
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos leer tu web ahora.");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeEnabled();
  });

  it("R3: a second tap replaces the first timer, and the destination is decided when it fires", async () => {
    reduceMotion(false);
    vi.useFakeTimers();
    let answer: (v: { sells: string; buyer: string; how: string }) => void = () => {};
    prefill.mockReturnValue(new Promise((ok) => (answer = ok)));
    const { onSave } = show(EMPTY_BASICS, { website: "acme-demo.example" });
    fireEvent.click(screen.getByRole("button", { name: /^Empiezo/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Intuyo/ }));
    expect(vi.getTimerCount()).toBe(1);
    // The reading lands between the tap and the move: the destination sees it.
    await act(async () => answer({ sells: "Software", buyer: "Pymes", how: "Demo" }));
    act(() => vi.advanceTimersByTime(150));
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ maturity: "sensing" }));
  });
});

describe("capa 5 fixes · the reading card (R5, V4, V5, V6, D18)", () => {
  it("V4: field, then Continuar/Atrás, then the reading card, then the ✓ lines", () => {
    show(
      { ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" },
      { website: "acme-demo.example" },
    );
    const continuar = screen.getByRole("button", { name: "Continuar" });
    const card = screen.getByRole("region", { name: "Leer mi web" });
    const lines = screen.getByRole("list", { name: "Lo que ya respondiste" });
    const after = (a: Node, b: Node) =>
      !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(after(field(), continuar)).toBe(true);
    expect(after(continuar, card)).toBe(true);
    expect(after(card, lines)).toBe(true);
  });

  it("R5: with the three answers complete, «Cambiar» opens the question without the reading card", () => {
    show(answered, { website: "acme-demo.example" });
    fireEvent.click(screen.getByRole("button", { name: "Cambiar ¿Qué vendes?" }));
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Leer mi web" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Leer mi web" })).toBeNull();
  });

  it("V6: Continuar and «Sí, seguir» carry no icon; Atrás keeps its arrow", () => {
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    expect(screen.getByRole("button", { name: "Continuar" }).querySelector("svg")).toBeNull();
    expect(screen.getByRole("button", { name: "Atrás" }).querySelector("svg")).not.toBeNull();
    cleanup();
    show(answered);
    expect(screen.getByRole("button", { name: "Sí, seguir" }).querySelector("svg")).toBeNull();
  });

  it("V5: a reading of pasted material says «de tu material»", async () => {
    prefill.mockResolvedValueOnce({ sells: "Software", buyer: "Pymes", how: "Demo" });
    show({ ...EMPTY_BASICS, maturity: "documented" });
    fireEvent.change(screen.getByRole("textbox", { name: "Tu material" }), {
      target: { value: "Pitch de prueba: software de nómina para pymes." },
    });
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Leer mi material" })),
    );
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(
      screen.getByText("Las leímos de tu material. Cambia lo que no esté bien."),
    ).toBeInTheDocument();
  });

  it("D18: without a company web the card asks for one; an owner's web is saved to the company and read", async () => {
    const onSaveWebsite = vi.fn(async (_url: string) => true);
    prefill.mockResolvedValueOnce({ sells: "Software", buyer: "Pymes", how: "Demo" });
    show({ ...EMPTY_BASICS, maturity: "sensing" }, { onSaveWebsite });
    const card = screen.getByRole("region", { name: "Leer mi web" });
    expect(card).toHaveTextContent("¿Prefieres que Nokko lo lea?");
    const read = screen.getByRole("button", { name: "Leer mi web" });
    expect(read).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Web de tu empresa (opcional)" }), {
      target: { value: "https://demo-web.example/" },
    });
    await act(async () => fireEvent.click(read));
    expect(onSaveWebsite).toHaveBeenCalledWith("https://demo-web.example/");
    expect(prefill).toHaveBeenCalledWith({ data: { url: "https://demo-web.example/", text: "" } });
    expect(heading("¿Está bien así?")).toBeInTheDocument();
    expect(
      screen.getByText("Las leímos de demo-web.example. Cambia lo que no esté bien."),
    ).toBeTruthy();
    expect(prefill).toHaveBeenCalledTimes(1);
  });

  it("D18: without permission to change the company, the web written is only used for the reading", async () => {
    prefill.mockResolvedValueOnce({ sells: "Software", buyer: "Pymes", how: "Demo" });
    show({ ...EMPTY_BASICS, maturity: "sensing" });
    fireEvent.change(screen.getByRole("textbox", { name: "Web de tu empresa (opcional)" }), {
      target: { value: "demo-web.example" },
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Leer mi web" })));
    expect(prefill).toHaveBeenCalledWith({ data: { url: "demo-web.example", text: "" } });
  });
});

describe("capa 5 fixes · the question in the URL (R6)", () => {
  it("each question is a history entry: browser back and forward move between questions", async () => {
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    type("Pymes de servicios");
    go();
    expect(heading("¿Cómo lo vendes hoy?")).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("q")).toBe("how");
    await act(async () => window.history.back());
    await waitFor(() => expect(heading("¿A quién se lo vendes?")).toBeInTheDocument());
    await act(async () => window.history.forward());
    await waitFor(() => expect(heading("¿Cómo lo vendes hoy?")).toBeInTheDocument());
  });

  it("a reload keeps a valid question from the URL, and falls back to the first unanswered one otherwise", () => {
    window.history.replaceState(null, "", "/onboarding?q=sells");
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    expect(heading("¿Qué vendes?")).toBeInTheDocument();
    cleanup();
    window.history.replaceState(null, "", "/onboarding?q=summary");
    show({ ...EMPTY_BASICS, maturity: "sensing", sells: "Software de nómina" });
    expect(heading("¿A quién se lo vendes?")).toBeInTheDocument();
    cleanup();
    window.history.replaceState(null, "", "/onboarding?q=nada");
    show(EMPTY_BASICS);
    expect(heading("¿Dónde estás hoy?")).toBeInTheDocument();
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
