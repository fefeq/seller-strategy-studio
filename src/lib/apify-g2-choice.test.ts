// specs/tanda-feedback-fede CA6 (F-018): a competitor name without an exact or prefix match in G2 is never the first
// result: the options are returned to be chosen, and choosing one runs no new search. Fictional names, no network.
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ modes: [] as string[], search: [] as unknown[] }));
vi.mock("@/lib/apify-gateway", () => ({
  runActor: async (_actor: unknown, input: { mode: string }) => {
    calls.modes.push(input.mode);
    return input.mode === "product_search"
      ? calls.search
      : [{ reviewText: "Bien", starRating: 4, productName: "Demo Suite" }];
  },
}));

import { g2Options, pickG2Product } from "./apify";
import { competitorReviewsCore } from "./apify-core";

const found = [
  { name: "Otra Cosa", slug: "otra-cosa" },
  { name: "Demo Suite", slug: "demo-suite" },
  ...["a", "b", "c", "d", "e"].map((x) => ({ name: `Extra ${x}`, slug: `extra-${x}` })),
];

beforeEach(() => {
  calls.modes.length = 0;
  calls.search = found;
});

describe("G2 product by name", () => {
  it("never takes the first result when nothing matches", () => {
    expect(pickG2Product(found, "Zeta")).toBeNull();
    expect(pickG2Product(found, "demo")?.name).toBe("Demo Suite");
  });
  it("offers at most five options", () => {
    expect(g2Options(found)).toHaveLength(5);
    expect(g2Options(found)[0]).toEqual({
      name: "Otra Cosa",
      url: "https://www.g2.com/products/otra-cosa/reviews",
    });
  });
  it("asks which one, without reading reviews of a guess", async () => {
    await expect(competitorReviewsCore("Zeta")).rejects.toMatchObject({
      options: g2Options(found),
    });
    expect(calls.modes).toEqual(["product_search"]);
  });
  it("reads the chosen option by its link, without searching again", async () => {
    const r = await competitorReviewsCore(g2Options(found)[1]!.url);
    expect(r.product.name).toBe("Demo Suite");
    expect(calls.modes).toEqual(["product_reviews"]);
  });
  it("with no results says so and asks for the link", async () => {
    calls.search = [];
    await expect(competitorReviewsCore("Zeta")).rejects.toThrow(
      "No encontramos ese producto en G2; pega la URL.",
    );
  });
});
