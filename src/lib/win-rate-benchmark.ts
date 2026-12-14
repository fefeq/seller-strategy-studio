// F-012 (specs/benchmark-win-rate, D2, D3): the only two win rates Nokko may offer as a starting point, each from a
// published study. Anything else (industry, size, sales motion, Spanish-speaking markets) has no verifiable figure.
// Pure, no I/O: the screens read the numbers from here and never write them as literals.
import type { Actuals } from "@/lib/pipeline-real";

/** `source` of the field_sources mark (provenance.ts). */
export const BENCHMARK_SOURCE = "ebsta_pavilion_2025";

const STUDY = {
  publisher: "Ebsta + Pavilion",
  report: "GTM Benchmarks Report 2025",
  year: 2025,
  scope: "datos 2024, tech/SaaS global",
  definition: "oportunidades ganadas sobre abiertas",
  /** D3: the study does not say what exactly it divides by. */
  caveat: "sin denominador definido por la fuente",
  url: "https://benchmarks.ebsta.com/2025-gtm-benchmarks",
} as const;

export const WIN_RATE_BENCHMARKS = [
  { id: "new_logo", value: 19, label: "nuevo logo", ...STUDY },
  { id: "expansion", value: 45, label: "expansión", ...STUDY },
] as const;

export type WinRateBenchmark = (typeof WIN_RATE_BENCHMARKS)[number];
export type BenchmarkId = WinRateBenchmark["id"];

export const BENCHMARK_EXPLAINED =
  "Nuevo logo: vender a clientes nuevos. Expansión: vender más a quienes ya son clientes.";

export const benchmarkById = (id: string | undefined) =>
  WIN_RATE_BENCHMARKS.find((b) => b.id === id);

/** «19 % · nuevo logo» */
export const benchmarkLabel = (b: WinRateBenchmark) => `${b.value} % · ${b.label}`;

/** The citation kept with a chosen value. */
export const benchmarkQuote = (b: WinRateBenchmark) =>
  `${benchmarkLabel(b)} · ${b.publisher}, ${b.report} · ${b.scope} · ${b.definition}, ${b.caveat} · ${b.url}`;

/** The study as shown under the options. */
export const benchmarkStudyText = () =>
  `${STUDY.publisher}, ${STUDY.report} · ${STUDY.scope} · ${STUDY.definition}`;

/** S5: names both figures, compares neither against the company's own. */
export const benchmarkReferenceText = () =>
  `Referencia de mercado: ${WIN_RATE_BENCHMARKS.map((b) => `${b.value} % ${b.label}`).join(" · ")} (${STUDY.publisher}, ${STUDY.year})`;

export const BENCHMARK_URL = STUDY.url;

/** S2: the threshold /metrics already uses, one closed deal in the window of `actuals()` (365 days). */
export const hasOwnWinRate = (a: Pick<Actuals, "closedSample">) => a.closedSample >= 1;
