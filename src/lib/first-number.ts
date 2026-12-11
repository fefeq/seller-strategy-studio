// «El pipeline que necesitas» (specs/onboarding-v2 D10, D20; pure, tested): the quarter quota divided by each approved
// win rate. Never averaged, never split between segments, never converted: what is missing is «sin dato».

export type FirstNumberLine = {
  name: string;
  winRate: number | null;
  pipeline: number | null;
  /** The rows that give the ends of the range. */
  extreme: "max" | "min" | null;
};
export type FirstNumberMissing = "quota" | "win_rate" | "segments" | "currency";
export type FirstNumber = {
  status: "ok" | "sin_dato";
  lines: FirstNumberLine[];
  range: { min: number; max: number } | null;
  missing: FirstNumberMissing[];
};

export function firstNumber(i: {
  quota: number | null;
  segments: { name: string; winRate: number | null }[];
  currency: string;
  /** Only when the quota is known to be in a currency (quotas store none today): a different one is never converted. */
  quotaCurrency?: string;
}): FirstNumber {
  const mixed = !!i.quotaCurrency && i.quotaCurrency !== i.currency;
  const quota = !mixed && i.quota != null && i.quota > 0 ? i.quota : null;
  const lines: FirstNumberLine[] = i.segments.map((s) => {
    const winRate = s.winRate != null && s.winRate > 0 && s.winRate <= 100 ? s.winRate : null;
    return {
      name: s.name,
      winRate,
      pipeline: quota != null && winRate != null ? Math.round(quota / (winRate / 100)) : null,
      extreme: null,
    };
  });
  const values = lines.flatMap((l) => (l.pipeline == null ? [] : [l.pipeline]));
  const range = values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
  if (range && range.min !== range.max)
    for (const l of lines)
      l.extreme = l.pipeline === range.max ? "max" : l.pipeline === range.min ? "min" : null;
  const missing: FirstNumberMissing[] = [];
  if (mixed) missing.push("currency");
  else if (quota == null) missing.push("quota");
  if (!lines.length) missing.push("segments");
  else if (lines.some((l) => l.winRate == null)) missing.push("win_rate");
  return { status: range ? "ok" : "sin_dato", lines, range, missing };
}

/** The conclusion of the last step (P1): a figure, a range or «sin dato». */
export function firstNumberHeadline(r: FirstNumber, money: (n: number) => string): string {
  if (!r.range) return "Pipeline necesario: sin dato";
  const { min, max } = r.range;
  const figure = min === max ? money(min) : `entre ${money(min)} y ${money(max)}`;
  return `Necesitas ${figure} de pipeline este trimestre`;
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2026-Q4» → «oct – dic 2026». */
export function quarterLabel(quarter: string): string {
  const [year, n] = quarter.split("-Q");
  const first = (Number(n) - 1) * 3;
  return `${MONTHS[first]} – ${MONTHS[first + 2]} ${year}`;
}
