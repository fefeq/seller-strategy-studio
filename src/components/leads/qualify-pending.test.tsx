// specs/avisos-cupo CA4 (D6, E10; escenario T9): next to «Calificar con IA», the cap per run is said only when some
// leads stay out of it, and after a run, what is left. MAX is replaced to prove no figure is written by hand.
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  job: null as null | Record<string, unknown>,
  running: false,
  start: vi.fn(),
}));

vi.mock("@/lib/lead-qualify", () => ({ MAX: 7 }));
vi.mock("@/components/background", () => ({
  useJob: () => ({ job: h.job, running: h.running, start: h.start }),
  useLeadTouched: () => vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { QualifyPending, useQualifyPending } from "./lead-qualification";

function Harness({ pending }: { pending: number }) {
  return <QualifyPending q={useQualifyPending(pending)} />;
}

const qc = new QueryClient();
const ui = (pending: number) => (
  <QueryClientProvider client={qc}>
    <Harness pending={pending} />
  </QueryClientProvider>
);
const cap = (n: number) =>
  `Hay ${n} leads sin calificar en tu empresa. La IA califica hasta 7 por vez: para el resto, vuelve a tocar «Calificar con IA».`;
const job = (id: string, done: number, input: Record<string, unknown> = {}) => ({
  id,
  status: "done",
  input,
  result: { done, failed: 0, error: null, moves: 0 },
});

beforeEach(() => {
  h.job = null;
  h.running = false;
  h.start.mockReset();
});
afterEach(cleanup);

describe("line about the cap per run", () => {
  it("with exactly MAX pending there is no line and the button is as before", () => {
    render(ui(7));
    expect(screen.getByRole("button").textContent).toBe("Calificar con IA (7)");
    expect(screen.queryByText(/sin calificar/)).toBeNull();
  });

  it("with one more, the line and «(MAX de N)»", () => {
    render(ui(8));
    expect(screen.getByRole("button").textContent).toBe("Calificar con IA (7 de 8)");
    const line = screen.getByText(cap(8));
    // V7: it starts where the actions do, at both widths.
    expect(line.className).not.toContain("text-right");
  });

  it("after the run it says how many are left, until the next click", () => {
    const { rerender } = render(ui(10));
    fireEvent.click(screen.getByRole("button"));
    h.job = job("j1", 7);
    rerender(ui(3));
    expect(
      screen.getByText("Calificaste 7. Quedan 3: vuelve a tocar «Calificar con IA»."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    rerender(ui(3));
    expect(screen.queryByText(/Calificaste/)).toBeNull();
  });

  it("one left is singular", () => {
    const { rerender } = render(ui(8));
    fireEvent.click(screen.getByRole("button"));
    h.job = job("j1", 7);
    rerender(ui(1));
    expect(
      screen.getByText("Calificaste 7. Queda 1: vuelve a tocar «Calificar con IA»."),
    ).toBeTruthy();
  });

  it("with none left the line goes with the button", () => {
    const { rerender, container } = render(ui(8));
    fireEvent.click(screen.getByRole("button"));
    h.job = job("j1", 7);
    rerender(ui(0));
    expect(container.textContent).toBe("");
  });

  it("an earlier run, a single lead's run or a run that qualified nobody say nothing", () => {
    h.job = job("old", 7);
    const { rerender } = render(ui(3));
    expect(screen.queryByText(/Calificaste/)).toBeNull();
    fireEvent.click(screen.getByRole("button"));
    h.job = job("j1", 1, { ids: ["x"] });
    rerender(ui(3));
    expect(screen.queryByText(/Calificaste/)).toBeNull();
    h.job = job("j2", 0);
    rerender(ui(3));
    expect(screen.queryByText(/Calificaste/)).toBeNull();
  });
});

describe("S5 · one MAX for the screen and both server paths", () => {
  it.each([
    "src/lib/lead-qualify.functions.ts",
    "src/lib/inngest/job-runner.server.ts",
    "src/components/leads/lead-qualification.tsx",
  ])("%s imports it and writes no cap by hand", (f) => {
    const src = readFileSync(f, "utf8");
    expect(src).toMatch(
      /import \{ MAX \} from "@\/lib\/lead-qualify"|import\("@\/lib\/lead-qualify"\)/,
    );
    expect(src).not.toMatch(/(slice\(0, |limit\(|pending > )25\b|"25 de "|const MAX = /);
  });
});
