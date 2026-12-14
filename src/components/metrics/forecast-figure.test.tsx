// specs/ui-amigable capa 4: «18.000 € / 18.000 €» keeps each amount whole; it wraps only between the two, if at all.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

import { ResumenKpis } from "./performance-panels";

afterEach(cleanup);

describe("ResumenKpis", () => {
  it("each amount of the forecast figure is unbreakable and the text is the same", () => {
    render(
      <ResumenKpis
        quarter="2026-Q4"
        money={(n) => `${n.toLocaleString("es-ES")} €`}
        quota={0}
        cov={{ ratio: 0, status: "low", undated: { count: 0, amount: 0 } }}
        openPipe={0}
        actual={18000}
        commit={18000}
        acc={{ diff: 0, accurate: true }}
        overall={{ won: 0, lost: 0, closed: 0, rate: null }}
      />,
    );
    const figure = screen.getByText("Forecast comprometido vs real").nextElementSibling!;
    expect(figure.textContent).toBe("18.000 € / 18.000 €");
    const parts = [...figure.querySelectorAll(".whitespace-nowrap")].map((n) => n.textContent);
    expect(parts).toEqual(["18.000 € /", "18.000 €"]);
    expect(figure.querySelector(".metric-s")).not.toBeNull();
  });
});
