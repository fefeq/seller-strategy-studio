export const CURRENCIES: Record<string, string> = {
  EUR: "Euro (EUR)",
  USD: "Dólar estadounidense (USD)",
  GBP: "Libra esterlina (GBP)",
  CHF: "Franco suizo (CHF)",
  MXN: "Peso mexicano (MXN)",
  COP: "Peso colombiano (COP)",
  CLP: "Peso chileno (CLP)",
  ARS: "Peso argentino (ARS)",
  PEN: "Sol peruano (PEN)",
  BRL: "Real brasileño (BRL)",
  UYU: "Peso uruguayo (UYU)",
  CAD: "Dólar canadiense (CAD)",
};

export function formatMoney(n: number, currency = "EUR", compact = false) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency,
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? "compact" : "standard",
  }).format(n);
}

/** Provider prices of the catalogue (orchestrator/planner.ts) are in euros: labelled as such, with cents. */
export const providerCost = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n);

export function currencySymbol(currency = "EUR") {
  return (
    new Intl.NumberFormat("es-ES", { style: "currency", currency })
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value ?? currency
  );
}

/** A 0–1 ratio as a whole percentage («0.123» → «12%»). The one percentage format for screens. */
export const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** A 0–1 ratio as a percentage with at most one decimal and the es-ES comma («0.3333» → «33,3%»). */
export const pct1 = (ratio: number) =>
  `${(Math.round(ratio * 1000) / 10).toLocaleString("es-ES", { maximumFractionDigits: 1 })}%`;
