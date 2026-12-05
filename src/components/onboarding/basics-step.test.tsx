// specs/onboarding-v3 CA1–CA4: the core questions come first, change only in tone with the maturity, prefill with a web
// and AI, can be answered by hand, and there is a single entry (no separate fast path). Fictitious data.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const prefill = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => prefill }));
vi.mock("@/lib/onboarding.functions", () => ({ prefillBasics: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { BasicsStep } from "./basics-step";
import { EMPTY_BASICS, type Basics } from "@/lib/onboarding-basics";

afterEach(() => {
  cleanup();
  prefill.mockReset();
});

function show(initial: Basics, opts: { website?: string; ai?: boolean } = {}) {
  const onNext = vi.fn();
  const onSave = vi.fn(async () => true);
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

describe("BasicsStep", () => {
  it("CA1/CA2: without a web the three questions are answered by hand and the flow goes on", () => {
    const { onNext } = show(EMPTY_BASICS, { ai: false });
    expect(screen.getByLabelText("1. ¿Qué vendes?")).toBeInTheDocument();
    expect(screen.getByLabelText("2. ¿A quién se lo vendes?")).toBeInTheDocument();
    expect(screen.getByLabelText("3. ¿Cómo lo vendes hoy?")).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Continuar" });
    expect(go).toBeDisabled();
    fireEvent.change(screen.getByLabelText("1. ¿Qué vendes?"), {
      target: { value: "Software de agenda" },
    });
    fireEvent.change(screen.getByLabelText("2. ¿A quién se lo vendes?"), {
      target: { value: "Clínicas dentales" },
    });
    fireEvent.change(screen.getByLabelText("3. ¿Cómo lo vendes hoy?"), {
      target: { value: "Con una demo" },
    });
    fireEvent.click(go);
    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ sells: "Software de agenda", buyer: "Clínicas dentales" }),
    );
    expect(screen.getByText("Sin clave de IA.")).toBeInTheDocument();
    expect(prefill).not.toHaveBeenCalled();
  });

  it("CA2: with the company web and AI the empty answers arrive prefilled and editable", async () => {
    prefill.mockResolvedValue({ sells: "Software", buyer: "Agencias", how: "Prueba gratis" });
    show(EMPTY_BASICS, { website: "postinapp.com" });
    await waitFor(() =>
      expect(screen.getByLabelText("2. ¿A quién se lo vendes?")).toHaveValue("Agencias"),
    );
    expect(prefill).toHaveBeenCalledWith({ data: { url: "postinapp.com", text: "" } });
    expect(screen.getByRole("status")).toHaveTextContent(/Precargadas por la IA/);
  });

  it("CA3: «Empiezo» shows an explanation and an example per question; «Documentado» is offered its material first", () => {
    show({ ...EMPTY_BASICS, maturity: "starting" }, { ai: false });
    expect(screen.getByText(/Esto será tu ICP/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Ejemplo: /)).toHaveLength(3);
    expect(screen.queryByRole("region", { name: "Tu material primero" })).toBeNull();
    cleanup();
    const { onDocsFirst } = show({ ...EMPTY_BASICS, maturity: "documented" }, { ai: false });
    expect(screen.getByRole("region", { name: "Tu material primero" })).toBeInTheDocument();
    expect(screen.queryByText(/Esto será tu ICP/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Subir mis archivos primero" }));
    expect(onDocsFirst).toHaveBeenCalled();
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
