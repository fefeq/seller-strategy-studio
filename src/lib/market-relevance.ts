// onboarding-v3 P1 and P6 (pure; tested). P1: the «Mercado y competidores» search of the onboarding reading brought
// sources that had nothing to do with the company (email finders, survey panels, Pinterest for a LinkedIn tool) and paid
// for them. A result is kept only when it names the brand or shares at least two of the company's own terms (read from
// its web and the person's answers). P6: the C-Levels debate names only companies present in the proposal.

const STOP = new Set(
  (
    "para como este esta estos estas pero porque cuando donde desde hasta sobre entre todo todos todas tambien muy mas " +
    "menos solo sola nuestro nuestra nuestros vuestra puede pueden hacer hace tiene tienen tener cada otro otra otros " +
    "otras sin con los las del una unos unas que por sus sea ser son fue han hay aqui alli ahora antes despues mismo " +
    "with your from that this have more about what which their there into will they them than then also only just " +
    "best free more most other over such very when where while would could should como empresa empresas cliente " +
    "clientes precio precios plan planes gratis mejor mejores alternativa alternativas competidores competitors " +
    "alternatives market mercado https http www com"
  ).split(" "),
);

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function words(s: string): string[] {
  return fold(s).match(/[a-z0-9]{4,}/g) ?? [];
}

/** The company's own vocabulary: the brand plus the most repeated meaningful words of its web and answers. */
export function companyTerms(i: { brand: string; site?: string; notes?: string }, max = 20) {
  const counts = new Map<string, number>();
  for (const w of words(`${i.site ?? ""} ${i.notes ?? ""}`.slice(0, 20_000)))
    if (!STOP.has(w)) counts.set(w, (counts.get(w) ?? 0) + 1);
  const brand = fold(i.brand).replace(/[^a-z0-9]/g, "");
  const top = [...counts.entries()]
    .filter(([w]) => w !== brand)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([w]) => w);
  return { brand, terms: top };
}

export type MarketItem = { title: string; snippet?: string | null; url?: string | null };

/** Keeps the results that name the brand or share at least two company terms; says how many were dropped. */
export function relevantMarketResults<T extends MarketItem>(
  items: readonly T[],
  t: { brand: string; terms: string[] },
): { kept: T[]; dropped: number } {
  const terms = new Set(t.terms);
  const kept = items.filter((it) => {
    const ws = new Set(words(`${it.title} ${it.snippet ?? ""} ${it.url ?? ""}`));
    if (t.brand.length >= 3 && ws.has(t.brand)) return true;
    let shared = 0;
    for (const w of ws) if (terms.has(w) && ++shared >= 2) return true;
    return false;
  });
  return { kept, dropped: items.length - kept.length };
}

/** The market search query: brand plus the two most telling words of what the company does. */
export function marketQuery(t: { brand: string; terms: string[] }): string {
  return [t.brand, ...t.terms.slice(0, 2)].filter(Boolean).join(" ");
}

/** P6: the rule the C-Levels debate follows so it never names a firm that is not in the sources. */
export const ONLY_SOURCED_NAMES =
  "Nombra solo empresas, marcas o personas que aparezcan en la propuesta (por ejemplo en alternativas, competidores o mejores clientes); no cites ninguna otra firma, aunque sea conocida. Si quieres hablar de un tipo de competidor que no aparece, descríbelo sin nombre.";
