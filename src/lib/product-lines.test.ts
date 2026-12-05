// specs/onboarding-v3 D7, CA9: products linked to a business line reach the strategy AI.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lineOptions, productsForStrategy } from "./product-lines";

const lines = [
  { id: "age", name: "Agencia y empresa", position: 1 },
  { id: "ind", name: null, position: 0 },
];

describe("productsForStrategy", () => {
  it("gives the AI each active product with its price, billing and line", () => {
    expect(
      productsForStrategy(
        [
          { name: "Plan Agencia", price: "199", billing: "monthly", business_line_id: "age" },
          { name: "Plan Go", price: 9, billing: "monthly", business_line_id: "ind" },
          { name: "Suelto", price: 50, billing: "one_off", business_line_id: null },
          { name: "Viejo", price: 1, billing: "annual", active: false },
        ],
        lines,
      ),
    ).toEqual([
      { nombre: "Plan Agencia", precio: 199, cobro: "monthly", linea: "Agencia y empresa" },
      { nombre: "Plan Go", precio: 9, cobro: "monthly", linea: "Línea 1" },
      { nombre: "Suelto", precio: 50, cobro: "one_off", linea: null },
    ]);
  });
  it("the line picker offers «Sin línea» and the lines in order", () => {
    expect(Object.values(lineOptions(lines))).toEqual([
      "Sin línea",
      "Línea 1",
      "Agencia y empresa",
    ]);
  });
  it("the strategy context reads the products (CA9)", () => {
    const src = readFileSync("src/lib/ai.functions.ts", "utf8");
    const ctx = src.slice(
      src.indexOf("async function strategyContext"),
      src.indexOf("export const synthesizeJourney"),
    );
    expect(ctx).toContain('from("products")');
    expect(ctx).toContain("productsForStrategy");
  });
});
