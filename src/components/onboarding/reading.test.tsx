// specs/onboarding-v2 · CA1, CA9, D1, D19 · T1, T2: the reading shows only its progress, moves on by itself and, when
// it fails, offers to go back to the sources or to go on without it. A fictitious job; the database is replaced.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  job: null as null | { status: string; step: string | null; error: string | null; input: unknown },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: state.job }) }) }),
    }),
  },
}));

vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: ["owner"] } }) }));

import { ReadingStep } from "./reading";

afterEach(cleanup);

const finding = (text: string) => ({ at: "2026-12-11T10:00:00Z", text, source: null });

function show(status: string, error: string | null = null) {
  state.job = {
    status,
    step: status === "running" ? "Leyendo tu web" : null,
    error,
    input: { depth: "standard", url: "ficticia.example" },
  };
  const calls = { next: vi.fn(), back: vi.fn(), skip: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReadingStep
        jobId="job-1"
        findings={[finding("Empiezo a leer tus fuentes")]}
        sources={["Web · https://ficticia.example", "plan.pdf", "Tus respuestas"]}
        onNext={calls.next}
        onBack={calls.back}
        onSkip={calls.skip}
        frame={(title, children) => (
          <>
            <h1>{title}</h1>
            {children}
          </>
        )}
      />
    </QueryClientProvider>,
  );
  return calls;
}

describe("ReadingStep", () => {
  it("T1: while it runs there is only progress: each source with its state and no button at all", async () => {
    const calls = show("running");
    await screen.findByRole("progressbar");
    expect(screen.getByRole("heading", { name: "Estoy leyendo tus fuentes" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual([
      "ficticia.exampleleyendo",
      "plan.pdfleyendo",
    ]);
    expect(screen.queryByRole("button")).toBeNull();
    // The log of the job is not shown and nothing asks to be confirmed.
    expect(screen.queryByText("Empiezo a leer tus fuentes")).toBeNull();
    expect(screen.getByText("Puedes salir: te avisamos cuando termine.")).toBeTruthy();
    expect(calls.next).not.toHaveBeenCalled();
  });

  it("T1: when it finishes it moves on by itself, once", async () => {
    const calls = show("done");
    await waitFor(() => expect(calls.next).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each(["failed", "cancelled"])(
    "T2: a %s reading says why and offers the two ways on",
    async (status) => {
      const calls = show(status, status === "failed" ? "La web no responde." : null);
      await screen.findByRole("heading", { name: "No pude terminar la lectura" });
      if (status === "failed") expect(screen.getByText("La web no responde.")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Volver a tus fuentes" }));
      fireEvent.click(screen.getByRole("button", { name: "Seguir sin lectura" }));
      expect(calls.back).toHaveBeenCalledTimes(1);
      expect(calls.skip).toHaveBeenCalledTimes(1);
      expect(screen.getAllByRole("button")).toHaveLength(2);
      expect(calls.next).not.toHaveBeenCalled();
    },
  );
});

describe("ReadingStep: the column and the bar (D19, V1, V2)", () => {
  it("keeps the 640 px column of the title, the step bar and the foot, also when it fails", async () => {
    show("running");
    const list = await screen.findByRole("list", { name: "Tus fuentes" });
    expect(list.parentElement!.className).toContain("max-w-[640px]");
    expect(list.parentElement!.className).toContain("mx-auto");
    cleanup();
    show("failed", "Fallo de prueba");
    const alert = await screen.findByRole("alert");
    expect(alert.className).toContain("max-w-[640px]");
    expect(alert.className).toContain("mx-auto");
  });

  it("draws indigo for what is done over a pending track, and a dot with the word for each source", async () => {
    show("running");
    const bar = await screen.findByRole("progressbar");
    expect(bar.className).toContain("bg-paper-sunk");
    expect(bar.className).toContain("dark:bg-hairline-firm");
    expect(bar.firstElementChild!.className).toContain("bg-accent-brand");
    for (const item of screen.getAllByRole("listitem")) {
      const dot = item.querySelector("[data-state-dot]")!;
      expect(dot.getAttribute("aria-hidden")).toBe("true");
      expect(dot.className).toContain("bg-accent-brand");
    }
  });
});

describe("ReadingStep: the web row (D19, N2)", () => {
  it("shows the domain with a globe, as the aside of step 3 does", async () => {
    show("running");
    const [web, file] = await screen.findAllByRole("listitem");
    expect(web!.querySelector("svg.lucide-globe")).toBeTruthy();
    expect(web!.textContent).not.toMatch(/Web ·|https/);
    expect(file!.querySelector("svg")).toBeNull();
  });
});
