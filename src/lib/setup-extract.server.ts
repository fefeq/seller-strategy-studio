// The AI proposal of a GTM setup from a company's web, texts and documents. Shared by «Proponer mi estrategia»
// (Configuración) and the onboarding background reading, so both ask the same thing.
import type { Db } from "@/lib/org-data";
import { ask } from "@/lib/ai-gateway";
import { SETUP_EXTRACTION_SCHEMA, type SetupProposal } from "@/lib/setup-extraction";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { SITE_INVALID, SITE_UNCHECKED, SITE_UNREADABLE, safeFetch } from "@/lib/safe-fetch.server";

/** Oli O2: at most this many bytes of a page are read; the stream is cut as soon as it gets there. */
const MAX_SITE_BYTES = 400_000;

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let out = "";
  while (bytes < MAX_SITE_BYTES) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    const part = value.subarray(0, MAX_SITE_BYTES - bytes);
    bytes += part.length;
    out += decoder.decode(part, { stream: true });
  }
  await reader.cancel().catch(() => undefined);
  return out + decoder.decode();
}

async function fetchSite(raw: string) {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error(SITE_INVALID);
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error(SITE_INVALID);
  // O-004: resolves the host, rejects internal addresses and validates every redirect hop.
  const res = await safeFetch(url.toString(), {
    headers: { "User-Agent": "NokkoBot/1.0", Accept: "text/html" },
    signal: AbortSignal.timeout(20_000),
  }).catch((e: unknown) => {
    if (e instanceof Error && (e.message === SITE_INVALID || e.message === SITE_UNCHECKED)) throw e;
    return null;
  });
  if (!res || !res.ok) throw new Error(SITE_UNREADABLE);
  // Oli O2: only text pages (text/html or another text/*), read with a cap.
  if (!/^text\//i.test(res.headers.get("content-type") ?? "")) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(SITE_UNREADABLE);
  }
  const html = await readCapped(res);
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 15_000);
}

/** Firecrawl reads the home page plus pricing/customers/product/about (also JavaScript sites); the plain fetch is the fallback. */
export async function readSite(url: string): Promise<string> {
  const { readCompanySite } = await import("@/lib/web-research-core");
  return readCompanySite(url)
    .then((r) => r.text)
    .catch((e) => {
      console.error("Firecrawl site read failed", safeErrorLog(e));
      return fetchSite(url);
    });
}

/**
 * F-009 (specs/uat-fede-1): what the AI may not write about the company. Part of every setup prompt (the reading of the
 * Puesta en marcha, Completar con IA and «Rehacer con IA»).
 */
export const TRUTH_RULES =
  " Reglas de veracidad, por encima de todo lo demás: (1) ninguna cifra que no aparezca tal cual en las fuentes: ni porcentajes, ni multiplicadores («el doble», «3x»), ni número de clientes, ahorros, plazos o resultados; la excepción son los derivados que este prompt pide (ACV = precio × 12, cuota trimestral = objetivo anual / 4), que sí calculas y explicas en notes o summary; (2) ningún superlativo ni exclusividad («el primero», «la primera solución», «el único», «líder», «el mejor», «nativo») salvo que una fuente lo diga literalmente; (3) ninguna capacidad, función, tecnología, integración ni garantía del producto que las fuentes no mencionen; (4) lo que deduces o supones y no está observado en las fuentes lleva « (hipótesis)» al final, pero solo en los textos libres de positioning (one_liner, short_pitch, elevator_pitch, tagline); los fragmentos que se componen en la frase o que leen otras herramientas (target_customer, need, category, key_benefit, competitive_alternative, differentiator) nunca llevan ese marcador: su nivel de evidencia va en basis (inferred o assumed) y, si hace falta, en notes. Si algo no tiene base, mejor null que inventarlo.";

const PROMPT =
  "Eres un estratega GTM B2B senior. A partir de la web, textos y documentos de una empresa, propones su configuración go-to-market: posicionamiento (marco de April Dunford), segmentos con rango de ACV y motion (plg <5K, inside 5K–50K, field 50K–250K, strategic >250K), ICPs con anti-ICP, 3 pilares de mensaje y hasta 5 perfiles de cuenta de ejemplo del ICP si se mencionan clientes o el tipo de cliente es claro (son ejemplos para entender el ICP, no cuentas: en domain pon siempre null). Español neutro (tú), sin signos de exclamación ni emoji. Sé concreto y basado en las fuentes; usa null cuando no haya base razonable (no inventes cifras de win rate o cuota si no aparecen: déjalas null). En segmentos, name es solo el nombre (sin prioridad, notas ni cifras): la prioridad va en priority (1 = el primero) y cualquier aclaración en notes; acv_min no puede ser mayor que acv_max: deriva la horquilla del pricing (plan más barato × 12 hasta el más caro × 12 por el número de perfiles o usuarios típico) y explícalo en notes; si el segmento tiene un único precio y no hay base para una horquilla, pon ese precio anual en acv_min y en acv_max y dilo en notes (nunca los dejes null teniendo un precio). Los pagos únicos (puesta en marcha, formación) no cuentan en el ACV. gross_margin_pct de cada segmento solo si las fuentes dan un margen (si dan uno general, ponlo en los segmentos que propones); si no, null. quarter_quota: el ACV nuevo a cerrar en el trimestre actual si las fuentes dan un objetivo trimestral (si dan uno anual, divídelo entre 4 y dilo en summary); si no, null. En positioning rellena alternatives, value y trend de Dunford; deja best_customers y differentiation en null, porque el cliente objetivo va solo en target_customer y la diferenciación solo en differentiator (nunca la misma idea en dos campos). target_customer, need, category, key_benefit, competitive_alternative y differentiator son trozos de la frase «Para [target_customer] que [need], [product_name] es [category] que [key_benefit]. A diferencia de [competitive_alternative], nosotros [differentiator].»: escríbelos en minúscula, sin punto final y sin repetir las palabras de la plantilla. Rellena los cuatro textos de la jerarquía: tagline, one_liner, short_pitch (problema, solución y prueba en 2-3 frases) y elevator_pitch. En questions pon 2-4 preguntas clave que faltan para afinar." +
  " En business_lines propón hasta 4 líneas de negocio: cada forma distinta de ganar dinero con su propio motor de venta (otro producto, otro tipo de cliente u otro ticket; por ejemplo planes individuales frente a planes para agencias o empresas). Para cada una: name corto; model (b2b si vende a empresas o profesionales, b2c a consumidores, marketplace si conecta oferta y demanda); acv = ticket anual por cliente de esa línea solo si las fuentes dan precios (deriva el anual del mensual × 12 y dilo en source), si no null: nunca un número por defecto; friction self_serve si el cliente lo prueba y compra solo, committee si necesita demo, integración o varias personas; stage idea, early (primeros clientes) o scale; source = de dónde sale en pocas palabras (por ejemplo «Web · precios»). Si solo hay una forma de vender, una línea; si no hay base, ninguna." +
  " En products lista los productos o planes que la empresa vende y aparecen en las fuentes: name tal como lo llaman, description en una frase, price y billing (monthly, annual u one_off) solo si una fuente da ese precio tal cual (no lo calcules, no lo conviertas de moneda ni de periodo; si no, price y billing null) y source = de dónde sale. Si no hay productos nombrados, lista vacía." +
  " En competidores y alternativas nombra solo empresas que aparezcan en las fuentes (web, documentos, notas o mercado); si no aparece ninguna, describe el tipo de alternativa sin inventar nombres." +
  " En basis pon, para cada bloque (company = empresa y moneda, icp, segments, positioning, messages = pilares, goals = cuota, products = productos), su nivel: confirmed si la fuente lo dice tal cual, inferred si lo deduces de las fuentes, assumed si es un supuesto tuyo sin base directa; y en source de dónde sale en pocas palabras (por ejemplo «Web · precios», «Business plan», «Texto pegado» o null si es un supuesto)." +
  TRUTH_RULES;

/** The whole instruction of a setup proposal (exported for its test: specs/uat-fede-1 CA2). */
export const SETUP_PROMPT = PROMPT;

type SetupCtx = {
  db: Db;
  orgId: string;
  userId: string;
  orgName: string;
  currency: string;
};

export async function extractSetupCore(
  ctx: SetupCtx,
  data: {
    url: string;
    site: string;
    text: string;
    files?: { filename: string; dataUrl: string }[];
    extra?: string;
  },
): Promise<SetupProposal> {
  const raw = await ask(
    PROMPT,
    JSON.stringify({
      empresa: ctx.orgName,
      moneda_actual: ctx.currency,
      web: data.url ? { url: data.url, texto: data.site } : null,
      notas: data.text || null,
      mercado_y_competidores: data.extra || null,
    }),
    // "low": the proposal is reviewed block by block anyway, and a long call gets cut by mobile browsers (~60 s).
    {
      effort: "low",
      schema: { name: "gtm_setup", schema: SETUP_EXTRACTION_SCHEMA },
      files: data.files,
      usage: { ...ctx, trigger: "manual", need: "setup_extract" },
    },
  );
  try {
    return JSON.parse(raw) as SetupProposal;
  } catch (e) {
    console.error("extractSetup invalid JSON", {
      name: e instanceof Error ? e.name : typeof e,
      outputLength: raw.length,
    });
    throw new Error("La IA no devolvió una propuesta válida. Inténtalo de nuevo.");
  }
}

/** «Rehacer con IA» one block: the whole proposal goes back with the person's hint; only that block is kept (mergeBlock). */
export async function redoBlockCore(
  ctx: SetupCtx,
  proposal: SetupProposal,
  block: string,
  hint: string,
): Promise<SetupProposal> {
  const raw = await ask(
    PROMPT +
      ` Ahora rehaces SOLO el bloque «${block}» de una propuesta ya hecha siguiendo la indicación de la persona; devuelve la propuesta completa con el resto igual.`,
    JSON.stringify({
      empresa: ctx.orgName,
      moneda_actual: ctx.currency,
      propuesta_actual: proposal,
      bloque: block,
      indicacion: hint,
    }),
    {
      effort: "low",
      schema: { name: "gtm_setup", schema: SETUP_EXTRACTION_SCHEMA },
      usage: { ...ctx, trigger: "manual", need: "setup_redo_block" },
    },
  );
  try {
    return JSON.parse(raw) as SetupProposal;
  } catch {
    throw new Error("La IA no devolvió una propuesta válida. Inténtalo de nuevo.");
  }
}
