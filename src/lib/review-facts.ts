// What the review says about each point and each block (specs/onboarding-v2 CA4, D6; pure, tested): every amount with
// its currency, «sin dato» for what is missing, never «?» and never an empty point.
import { BILLING_SUFFIX, type Billing } from "@/lib/deal-lines";
import { formatMoney } from "@/lib/money";
import { itemDetail } from "@/lib/setup-extraction";
import type { Missing, ReviewItem } from "@/lib/review-items";

const MOTION: Record<string, string> = {
  plg: "PLG",
  inside: "Inside",
  field: "Field",
  strategic: "Strategic",
};

const number = (v: unknown) => (typeof v === "number" ? v : null);

/** The one or two lines under the name of a point. */
export function pointFacts(it: ReviewItem, currency: string): string {
  const a = it.args;
  const money = (n: number) => formatMoney(n, currency);
  switch (it.tool) {
    case "upsert_segment": {
      if (it.key.startsWith("wr-")) return "Ya está en tus segmentos: solo falta su win rate.";
      const min = number(a.acv_min);
      const max = number(a.acv_max);
      const acv =
        min != null && max != null
          ? `ACV ${money(min)} – ${money(max)}`
          : min != null
            ? `ACV desde ${money(min)}`
            : max != null
              ? `ACV hasta ${money(max)}`
              : "ACV sin dato";
      const win = number(a.win_rate_target);
      return [
        acv,
        win != null
          ? `win rate ${win.toLocaleString("es-ES")} %`
          : it.needs === "win_rate"
            ? null
            : // protectManual keeps what the company already wrote out of the item.
              "win rate sin cambios",
        typeof a.motion === "string" ? (MOTION[a.motion] ?? a.motion) : null,
        number(a.ae_quota) != null ? `cuota anual AE ${money(a.ae_quota as number)}` : null,
        typeof a.notes === "string" && a.notes ? a.notes : null,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "set_quota":
      return number(a.amount) != null ? money(a.amount as number) : "ACV nuevo a cerrar";
    case "upsert_product": {
      const price = number(a.price);
      const suffix = a.billing ? BILLING_SUFFIX[a.billing as Billing] : "";
      return [
        typeof a.description === "string" ? a.description : null,
        price != null ? `${money(price)}${suffix}` : "Precio: sin dato",
        it.source ? `Fuente: ${it.source}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    case "set_currency":
      return "Solo reetiqueta importes: no convierte.";
    default:
      return itemDetail(it.tool, a) || it.detail || "sin dato";
  }
}

/** Does this point carry a figure read from the sources, whose currency has to be confirmed (S7)? */
export function hasAmount(it: ReviewItem): boolean {
  const a = it.args;
  if (it.tool === "upsert_segment")
    return [a.acv_min, a.acv_max, a.ae_quota].some((v) => v != null);
  if (it.tool === "set_quota") return a.amount != null;
  if (it.tool === "upsert_product") return !it.exists && a.price != null;
  return false;
}

export const MISSING_WAIT: Record<Missing, [one: string, many: string]> = {
  price: ["espera su precio", "esperan su precio"],
  win_rate: ["espera su win rate", "esperan su win rate"],
  quota: ["espera tu cuota", "esperan tu cuota"],
};

export function reviewHeadline(total: number, pending: number): string {
  if (!total) return "Ya tenías todo escrito: no hay nada nuevo que guardar";
  const blocks = total === 1 ? "1 bloque" : `${total} bloques`;
  if (!pending) return total === 1 ? "Revisaste el bloque" : `Revisaste los ${blocks}`;
  return `Entendí tu negocio en ${blocks}: te ${pending === 1 ? "queda 1" : `quedan ${pending}`} por revisar`;
}
