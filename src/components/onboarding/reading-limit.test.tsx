// specs/tanda-flujos CA5 (P-047): a reading stopped by the EUR limit says what each role can do, and «Seguir sin
// lectura» is the main way out. Fictitious job.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ roles: ["owner"] as string[] }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              status: "failed",
              step: null,
              error: "Has llegado al límite mensual de gasto en fuentes.",
              input: {},
            },
          }),
        }),
      }),
    }),
  },
}));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { roles: state.roles } }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));

import { ReadingStep } from "./reading";

afterEach(cleanup);

function show(roles: string[]) {
  state.roles = roles;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReadingStep
        jobId="job-1"
        findings={[]}
        sources={[]}
        onNext={() => undefined}
        onBack={() => undefined}
        onSkip={() => undefined}
      />
    </QueryClientProvider>,
  );
}

describe("CA5 límite EUR en la lectura", () => {
  it("Owner: «Súbelo en Conexiones» links to /integrations", async () => {
    show(["owner"]);
    const link = await screen.findByRole("link", { name: /Súbelo en Conexiones/ });
    expect(link.getAttribute("href")).toBe("/integrations");
    expect(screen.queryByText(/Pídele al Owner/)).toBeNull();
  });
  it("Sales Leader: asks the Owner, no link", async () => {
    show(["sales_leader"]);
    await screen.findByText(/Pídele al Owner que suba el límite/);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("«Seguir sin lectura» comes first and is the primary one", async () => {
    show(["sales_leader"]);
    const buttons = await screen.findAllByRole("button");
    expect(buttons[0]?.textContent).toBe("Seguir sin lectura");
    expect(buttons[1]?.textContent).toBe("Volver a tus fuentes");
  });
});
