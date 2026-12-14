// The points of the onboarding review (specs/onboarding-v2 D9, D15, D20; pure, tested): what each proposed item still
// needs before it can be saved. A point waiting for its datum is not counted and not sent; a product whose name is
// already in the catalogue is never sent. Nothing is estimated: what is missing is written by the person.
import type { ProposalItem } from "@/lib/setup-extraction";
import type { BenchmarkId } from "@/lib/win-rate-benchmark";

export type Missing = "price" | "win_rate" | "quota";
export type Billing = "monthly" | "annual" | "one_off";
export type ReviewItem = ProposalItem & {
  needs?: Missing;
  /** The product is already in Productos. */
  exists?: boolean;
};
/** What the person typed in the dashed field of a point. */
export type Typed = {
  value?: string;
  billing?: Billing | "";
  /** The win rate came from the market reference (F-012); typing drops it. */
  reference?: BenchmarkId | undefined;
};

const norm = (s: unknown) =>
  String(s ?? "")
    .trim()
    .toLowerCase();

/** A number as people write it in Spanish («100.000», «1.250,50», «22,5», «0»); null when it is not a number ≥ 0. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

const validRate = (v: unknown): boolean => typeof v === "number" && v > 0 && v <= 100;

export function reviewItems(
  items: ProposalItem[],
  ctx: {
    segments: { id: string; name: string; win_rate_target?: number | null }[];
    /** The person already has a quota above 0 for the current quarter. */
    hasMyQuota: boolean;
    productNames: string[];
  },
): ReviewItem[] {
  const products = new Set(ctx.productNames.map(norm));
  const asked = new Set<string>();
  const out: ReviewItem[] = items.map((it) => {
    if (it.tool === "upsert_product") {
      if (products.has(norm(it.args.name))) return { ...it, exists: true };
      return it.args.price == null || it.args.billing == null ? { ...it, needs: "price" } : it;
    }
    if (it.tool === "upsert_segment") {
      const existing = ctx.segments.find(
        (s) => s.id === it.args.segment_id || norm(s.name) === norm(it.args.name),
      );
      if (existing) asked.add(existing.id);
      if (validRate(it.args.win_rate_target)) return it;
      const args = { ...it.args };
      delete args.win_rate_target;
      return validRate(Number(existing?.win_rate_target))
        ? { ...it, args }
        : { ...it, args, needs: "win_rate" };
    }
    return it;
  });
  // A segment of the company without win rate and without a point of its own asks only that field.
  for (const s of ctx.segments)
    if (!asked.has(s.id) && !validRate(Number(s.win_rate_target)))
      out.push({
        key: `wr-${s.id}`,
        group: "Segmentos",
        label: s.name,
        detail: "",
        tool: "upsert_segment",
        args: { segment_id: s.id, name: s.name },
        needs: "win_rate",
      });
  if (!ctx.hasMyQuota && !out.some((i) => i.tool === "set_quota"))
    out.push({
      key: "quota",
      group: "Cuota",
      label: "Cuota de este trimestre",
      detail: "",
      tool: "set_quota",
      args: {},
      needs: "quota",
    });
  return out;
}

/** The item ready to be saved with what the person typed, or null while it still waits (or must not be sent). */
export function fillItem(it: ReviewItem, typed: Typed): ReviewItem | null {
  if (it.exists) return null;
  // F-010 (specs/uat-fede-1): 0 written by the person is a free plan; a negative or unreadable price is never sent.
  // A 0 read by the AI is still dropped in proposalItems, so it is asked (never the column default).
  if (it.tool === "upsert_product" && it.args.price != null && !(Number(it.args.price) >= 0))
    return null;
  if (!it.needs) return it;
  const n = parseAmount(typed.value ?? "");
  if (it.needs === "price") {
    // The price from a source stays; only what is missing is taken from the person.
    const price = (it.args.price as number | undefined) ?? n;
    const billing = (it.args.billing as Billing | undefined) ?? typed.billing;
    return price != null && price >= 0 && billing
      ? { ...it, args: { ...it.args, price, billing } }
      : null;
  }
  if (n == null || n <= 0) return null;
  if (it.needs === "quota") return { ...it, args: { amount: n } };
  return n <= 100 ? { ...it, args: { ...it.args, win_rate_target: n } } : null;
}
