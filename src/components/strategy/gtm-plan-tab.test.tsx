// Plan GTM tab: the fictional «NubeOps» example plan is only for demo mode; a real company sees an empty state.
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, search }: { children: ReactNode; search: { tab: string } }) => (
    <a href={`/strategy?tab=${search.tab}`}>{children}</a>
  ),
}));
vi.mock("@/hooks/use-me", () => ({ useCurrency: () => ({ money: (n: number) => `${n} EUR` }) }));

import { GtmPlanTab } from "@/components/strategy/gtm-plan";

describe("GtmPlanTab", () => {
  it("a real company never sees the fictional NubeOps plan, only where its plan starts", () => {
    render(<GtmPlanTab demo={false} />);
    expect(screen.getByText("Tu Plan GTM")).toBeInTheDocument();
    expect(screen.queryByText(/NubeOps/)).not.toBeInTheDocument();
    expect(screen.queryByText(/datos ficticios/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Define tu ICP" })).toHaveAttribute(
      "href",
      "/strategy?tab=icp",
    );
    expect(
      screen.getByRole("link", { name: "Elige tus modelos de venta por segmento" }),
    ).toHaveAttribute("href", "/strategy?tab=motions");
  });

  it("demo mode keeps the example plan", () => {
    render(<GtmPlanTab demo />);
    expect(screen.getByText(/Plan de ejemplo con datos ficticios/)).toBeInTheDocument();
  });
});
