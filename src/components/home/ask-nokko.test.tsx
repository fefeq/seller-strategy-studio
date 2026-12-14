// specs/ui-amigable capa 3 (CA3, E5; escenarios E-3.4, E-3.8, E-3.9): «¿Qué movemos hoy?» sends the question to the
// agent panel with ↵ (a fresh conversation that sends by itself), ⇧↵ adds a line, empty or with the AI paused it is
// off. The AI pause turns off the field only; the Owner reads FL-84 («Ver el tope»), the rest FL-85. No AI is called
// here: the agent panel is replaced.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({ open: vi.fn() }));

vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: h.open }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, children }: { to: string; hash?: string; children: ReactNode }) => (
    <a href={hash ? `${to}#${hash}` : to}>{children}</a>
  ),
}));

import { AskNokko } from "./ask-nokko";

function setDesktop(desktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: desktop && q.includes("min-width"),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  h.open.mockReset();
  setDesktop(true);
});
afterEach(cleanup);

const field = () => screen.getByRole("textbox", { name: "¿Qué movemos hoy?" });
const send = () => screen.getByRole("button", { name: "Enviar" });

describe("AskNokko", () => {
  it("↵ opens the agent with the question already sent, in a fresh conversation, and empties the field", () => {
    render(<AskNokko paused={false} owner />);
    fireEvent.change(field(), { target: { value: "  ¿qué cuentas llamo primero?  " } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(h.open).toHaveBeenCalledTimes(1);
    expect(h.open).toHaveBeenCalledWith({ prompt: "¿qué cuentas llamo primero?", fresh: true });
    // E-3.9: nothing is left to send again after a reload or going back.
    expect(field()).toHaveValue("");
  });

  it("⇧↵ adds a line and does not send", () => {
    render(<AskNokko paused={false} owner />);
    fireEvent.change(field(), { target: { value: "primera línea" } });
    const notPrevented = fireEvent.keyDown(field(), { key: "Enter", shiftKey: true });
    expect(notPrevented).toBe(true);
    expect(h.open).not.toHaveBeenCalled();
  });

  it("↵ while composing (IME) does not send", () => {
    render(<AskNokko paused={false} owner />);
    fireEvent.change(field(), { target: { value: "hola" } });
    fireEvent.keyDown(field(), { key: "Enter", isComposing: true });
    expect(h.open).not.toHaveBeenCalled();
  });

  it("empty (or only spaces) = Enviar off and ↵ does nothing", () => {
    render(<AskNokko paused={false} owner />);
    expect(send()).toBeDisabled();
    fireEvent.change(field(), { target: { value: "   " } });
    expect(send()).toBeDisabled();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(h.open).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: "x" } });
    expect(send()).toBeEnabled();
    fireEvent.click(send());
    expect(h.open).toHaveBeenCalledWith({ prompt: "x", fresh: true });
  });

  it("says «Nada sale sin tu permiso» under the field (P13), with no status dot (V7)", () => {
    const { container } = render(<AskNokko paused={false} owner={false} />);
    expect(screen.getByText(/Nada sale sin tu permiso/)).toBeInTheDocument();
    expect(container.querySelector(".bg-state-ok")).toBeNull();
  });

  it("takes the focus on entering only on desktop", () => {
    render(<AskNokko paused={false} owner />);
    expect(field()).toHaveFocus();
    cleanup();
    setDesktop(false);
    render(<AskNokko paused={false} owner />);
    expect(field()).not.toHaveFocus();
  });
});

describe("AskNokko with the AI paused (E-3.8)", () => {
  it("the field and Enviar are off and nothing is sent; the Owner sees «Ver el tope» (FL-84)", () => {
    render(<AskNokko paused owner />);
    expect(field()).toBeDisabled();
    expect(send()).toBeDisabled();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(h.open).not.toHaveBeenCalled();
    expect(screen.getByText(/La IA está en pausa/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver el tope" })).toHaveAttribute(
      "href",
      "/integrations#tope-ia",
    );
    expect(field()).not.toHaveFocus();
  });

  it("V8: says when it resumes only when that is known", () => {
    render(<AskNokko paused owner resumes="Se reanuda el 1 de enero." />);
    expect(screen.getByText(/Se reanuda el 1 de enero\./)).toBeInTheDocument();
    cleanup();
    render(<AskNokko paused owner resumes={null} />);
    expect(screen.queryByText(/reanuda/)).toBeNull();
  });

  it("anyone else reads «Pídele al Owner que lo revise.» (FL-85) and gets no link to the cap", () => {
    render(<AskNokko paused owner={false} />);
    expect(screen.getByText("Pídele al Owner que lo revise.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver el tope" })).toBeNull();
  });
});
