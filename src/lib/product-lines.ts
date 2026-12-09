// onboarding-v3 D7 (pure; tested): a business line is «what you sell and to whom», a product is «the price you charge
// for it». Products belong to a line (products.business_line_id, migration 0111) and enter the strategy AI context.

export const PRODUCT_LINE_HELP =
  "La línea de negocio es qué vendes y a quién (con su propio motor de venta); el producto es el precio con el que lo cobras. Vincula cada producto con su línea: así la IA de estrategia sabe qué cuesta cada forma de vender.";

type ProductRow = {
  name: string;
  price: number | string | null;
  billing: string | null;
  active?: boolean | null;
  business_line_id?: string | null;
};
type LineRow = { id: string; name: string | null; position: number };

const lineName = (l: LineRow) => l.name || `Línea ${l.position + 1}`;

/** Active products for the strategy AI: name, price, billing and the line they belong to (null = sin línea). */
export function productsForStrategy(
  products: readonly ProductRow[],
  lines: readonly LineRow[],
  max = 20,
) {
  return products
    .filter((p) => p.active !== false && p.name?.trim())
    .slice(0, max)
    .map((p) => {
      const l = lines.find((x) => x.id === p.business_line_id);
      const price = Number(p.price);
      return {
        nombre: p.name.trim(),
        precio: Number.isFinite(price) ? price : null,
        cobro: p.billing ?? null,
        linea: l ? lineName(l) : null,
      };
    });
}

/** Options for the line picker of a product: «Sin línea» plus each line by name and position. */
export function lineOptions(lines: readonly LineRow[]): Record<string, string> {
  return {
    "": "Sin línea",
    ...Object.fromEntries(
      [...lines].sort((a, b) => a.position - b.position).map((l) => [l.id, lineName(l)]),
    ),
  };
}
