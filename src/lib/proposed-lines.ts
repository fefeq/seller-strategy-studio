// onboarding-v3 D12–D13 (pure; tested): the business lines the reading proposes and which line each proposed segment
// belongs to. A line's ticket is a point (its annual ticket); a segment fits a line when its ACV range contains that
// ticket and its sales model matches the line's adoption (self-serve or committee). A segment that fits no line stays
// «sin línea» and the screen says so: it is never put on the primary line in silence (P3).
import type { ProposedLine, SetupProposal } from "@/lib/setup-extraction";

export const MAX_LINES = 4;
const MODELS = new Set(["b2b", "b2c", "marketplace"]);
const FRICTIONS = new Set(["self_serve", "committee"]);
const STAGES = new Set(["idea", "early", "scale"]);

/** The lines of a proposal, cleaned: at most four, valid answers only, and a ticket only when it is a positive number (P7). */
export function proposedLines(p: Pick<SetupProposal, "business_lines"> | null | undefined) {
  const out: ProposedLine[] = [];
  const seen = new Set<string>();
  for (const l of p?.business_lines ?? []) {
    const name = String(l?.name ?? "")
      .trim()
      .slice(0, 200);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    if (!MODELS.has(l.model) || !FRICTIONS.has(l.friction) || !STAGES.has(l.stage)) continue;
    seen.add(key);
    out.push({
      name,
      model: l.model,
      acv: typeof l.acv === "number" && Number.isFinite(l.acv) && l.acv > 0 ? l.acv : null,
      friction: l.friction,
      stage: l.stage,
      source: typeof l.source === "string" && l.source.trim() ? l.source.trim() : null,
    });
    if (out.length === MAX_LINES) break;
  }
  return out;
}

/** Proposed lines still to decide: not saved yet (same name as a saved line) and not discarded by the person. */
export function pendingLines(
  proposed: ProposedLine[],
  saved: { name: string | null }[],
  discarded: readonly string[],
) {
  const taken = new Set([
    ...saved.map((l) => (l.name ?? "").trim().toLowerCase()).filter(Boolean),
    ...discarded.map((d) => d.trim().toLowerCase()),
  ]);
  return proposed.filter((l) => !taken.has(l.name.toLowerCase()));
}

export type LineForMatch = { id: string; acv: number; model: string; friction: string };
export type SegmentForMatch = { acv_min?: unknown; acv_max?: unknown; motion?: unknown };

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v)
    ? v
    : typeof v === "string" && v.trim() && Number.isFinite(Number(v))
      ? Number(v)
      : null;

/**
 * The line whose ticket falls inside the segment's ACV range; with several, the one closest to the middle of the range.
 * A segment with no range, or a range that holds no line's ticket, gets null (shown as «sin línea»).
 */
export function lineForSegment(
  seg: SegmentForMatch,
  lines: readonly LineForMatch[],
): string | null {
  const lo = num(seg.acv_min);
  const hi = num(seg.acv_max) ?? lo;
  if (lo == null || hi == null) return null;
  const [min, max] = lo <= hi ? [lo, hi] : [hi, lo];
  // A self-serve segment (plg) only fits a self-serve line, a field or strategic one only a committee line; inside, any.
  const compatible = (l: LineForMatch) =>
    seg.motion === "plg"
      ? l.friction === "self_serve"
      : seg.motion === "field" || seg.motion === "strategic"
        ? l.friction === "committee"
        : true;
  const fits = lines.filter((l) => l.acv >= min && l.acv <= max && compatible(l));
  if (!fits.length) return null;
  const mid = (min + max) / 2;
  return [...fits].sort((a, b) => Math.abs(a.acv - mid) - Math.abs(b.acv - mid))[0]!.id;
}

/** Adds the matching line to every new proposed segment (and an explicit null to those that fit none). */
export function withSegmentLines<T extends { tool: string; args: Record<string, unknown> }>(
  items: T[],
  lines: readonly LineForMatch[],
): T[] {
  if (!lines.length) return items;
  return items.map((it) =>
    // an existing segment keeps the line a person gave it
    it.tool === "upsert_segment" && !it.args.segment_id
      ? { ...it, args: { ...it.args, business_line_id: lineForSegment(it.args, lines) } }
      : it,
  );
}

/** «Línea: X» or «Sin línea» for a proposed segment, so the person sees the assignment before approving. */
export function segmentLineLabel(
  lineId: unknown,
  lines: readonly { id: string; name: string | null; position: number }[],
): string {
  const l = lines.find((x) => x.id === lineId);
  return l ? `Línea: ${l.name || `Línea ${l.position + 1}`}` : "Sin línea";
}
