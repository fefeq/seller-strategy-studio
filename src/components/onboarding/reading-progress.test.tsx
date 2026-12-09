// specs/onboarding-v3 D4/CA5: while the reading runs it shows «Paso N de M · faltan X min» and a bar; never once it ended.
import { cleanup, render, screen } from "@testing-library/react";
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
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { roles: ["owner"], user: { id: "user-ana" } } }),
}));
vi.mock("@/components/confirm-dialog", () => ({
  askConfirm: vi.fn(),
  askText: vi.fn(),
  askUnsaved: vi.fn(),
}));

import { ReadingStep } from "./reading";

afterEach(cleanup);

function show(status: string, step: string | null) {
  state.job = { status, step, error: null, input: { depth: "standard", url: "postinapp.com" } };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReadingStep
        jobId="job-1"
        findings={[]}
        sources={["Web · https://postinapp.com"]}
        onNext={() => {}}
        onBack={() => {}}
        onChange={async () => {}}
      />
    </QueryClientProvider>,
  );
}

describe("ReadingStep: real progress", () => {
  it("running: step N of M, time left and a progress bar", async () => {
    show("running", "Leyendo tu web");
    expect(await screen.findByTestId("reading-progress")).toHaveTextContent(
      /^Paso 1 de 2 · faltan 1–2 min$/,
    );
    expect(screen.getByRole("progressbar", { name: "Avance de la lectura" })).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
  });

  it("done: no progress line", async () => {
    show("done", "Proponiendo tu estrategia");
    await screen.findByText("Lectura terminada");
    expect(screen.queryByTestId("reading-progress")).toBeNull();
  });
});
