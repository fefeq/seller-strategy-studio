// specs/ui-amigable D19 (X10): the isotype of the collapsed rail and the lockup of the full menu are one brand: the same
// indigo for the brace curve, the same ink, never a second accent.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Brace, ISOTIPO_CURVE, Isotipo, Lockup } from "@/components/brand";

afterEach(cleanup);
const curve = (c: HTMLElement) => c.querySelector('path[d^="M29 9"]')!;

describe("brand colours", () => {
  it("lockup and line brace draw the curve in the brand indigo", () => {
    for (const el of [<Lockup key="l" />, <Brace key="b" />]) {
      const { container, unmount } = render(el);
      expect(curve(container).getAttribute("stroke")).toBe("var(--color-accent-brand)");
      unmount();
    }
  });
  it("the isotype uses the same indigo token and the ink of the lockup", () => {
    const { container } = render(<Isotipo />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("class")!.split(" ")).toContain("text-accent-brand");
    expect(container.querySelector(`path[d="${ISOTIPO_CURVE}"]`)!.getAttribute("stroke")).toBe(
      "currentColor",
    );
    expect(container.querySelector("rect")!.getAttribute("fill")).toBe("var(--color-ink)");
    expect(container.innerHTML).not.toContain("series-3");
  });
});
