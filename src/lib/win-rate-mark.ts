// F-012 CA4: the field_sources to save with a win rate picked from the market reference.
import type { Json } from "@/integrations/supabase/types";
import { keepUnreadable, stampConfirmed } from "@/lib/provenance";
import { BENCHMARK_SOURCE, benchmarkQuote, type WinRateBenchmark } from "@/lib/win-rate-benchmark";

export function referenceMarks(prev: unknown, ref: WinRateBenchmark, userId: string) {
  const marks = stampConfirmed(
    prev,
    [{ field: "win_rate_target", source: BENCHMARK_SOURCE, quote: benchmarkQuote(ref) }],
    userId,
    new Date().toISOString(),
  );
  return keepUnreadable(prev, marks) as unknown as NonNullable<Json>;
}
