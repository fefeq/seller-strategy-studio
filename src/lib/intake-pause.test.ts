// specs/avisos-cupo S1–S3, S6, D7 (escenarios T1, T5, T6, T7): the one rule for «paused by the daily limit» and today's
// use of the quota. Fictional connections only.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LEAD_SOURCE_COLUMNS,
  isLimitPaused,
  perSendLimit,
  quotaTight,
  usedToday,
} from "./intake-pause";
import { LEAD_LIMITS, MAX_ACCOUNTS_PER_SEND } from "./leads";
import { FIELD_HELP } from "./field-help-data";

const source = (o: Partial<Parameters<typeof quotaTight>[0]> = {}) => ({
  kind: "leads",
  daily_limit: 200,
  max_per_request: 50,
  day_count: 0,
  day_date: "2026-12-14",
  ...o,
});

afterEach(() => vi.useRealTimers());

describe("S2 · paused by the daily limit", () => {
  it("inactive with a reason", () => {
    expect(isLimitPaused({ active: false, paused_reason: "Límite diario" })).toBe(true);
  });
  it("paused by hand has no reason", () => {
    expect(isLimitPaused({ active: false, paused_reason: null })).toBe(false);
  });
  it("an active connection is never paused, whatever it kept", () => {
    expect(isLimitPaused({ active: true, paused_reason: "Límite diario" })).toBe(false);
  });
});

describe("S3 · today is the UTC date", () => {
  const full = source({ day_count: 200, day_date: "2026-12-14" });

  it("at 23:59 UTC the count of that day still counts", () => {
    vi.useFakeTimers({ now: new Date("2026-12-14T23:59:00Z") });
    expect(usedToday(full)).toBe(200);
  });
  it("at 00:01 UTC the next day it is 0, wherever the person is", () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T00:01:00Z") });
    expect(usedToday(full)).toBe(0);
  });
  it("a connection that never received anything uses 0", () => {
    vi.useFakeTimers({ now: new Date("2026-12-14T10:00:00Z") });
    expect(usedToday(source({ day_count: 0, day_date: null }))).toBe(0);
  });
});

describe("S6 / D7 · tight = less room than one send", () => {
  const at = (day_count: number) => quotaTight(source({ day_count }));
  it.each([
    [200, true],
    [170, true],
    [151, true],
    [150, false],
    [20, false],
  ])("%i of 200 with 50 per send → %s", (count, tight) => {
    vi.useFakeTimers({ now: new Date("2026-12-14T10:00:00Z") });
    expect(at(count)).toBe(tight);
  });
  it("a stored per-send above what the link accepts counts as the cap", () => {
    expect(perSendLimit({ kind: "leads", max_per_request: 500 })).toBe(LEAD_LIMITS.maxLeads);
    expect(perSendLimit({ kind: "accounts", max_per_request: 900 })).toBe(MAX_ACCOUNTS_PER_SEND);
    expect(perSendLimit({ kind: "leads", max_per_request: 30 })).toBe(30);
  });
});

describe("S1 · reads of lead_sources", () => {
  it("never ask for everything nor the key hash", () => {
    expect(LEAD_SOURCE_COLUMNS).not.toContain("*");
    expect(LEAD_SOURCE_COLUMNS).not.toContain("token_hash");
    for (const f of [
      "src/routes/_authenticated/leads.entrada.tsx",
      "src/routes/_authenticated/leads.index.tsx",
      "src/routes/_authenticated/home.tsx",
    ])
      expect(readFileSync(f, "utf8"), f).not.toMatch(
        /from\("lead_sources"\)\s*\.select\(\s*("\*|\)|`)/,
      );
  });
});

describe("R6 · the largest daily limit is written once", () => {
  it.each(["src/routes/_authenticated/leads.entrada.tsx", "src/components/leads/pause-notice.tsx"])(
    "%s takes it from intake-pause",
    (f) => {
      const src = readFileSync(f, "utf8");
      expect(src).toContain("MAX_DAILY_LIMIT");
      expect(src).not.toContain("20000");
    },
  );
});

describe("V13 · the field keeps its help under its one name", () => {
  it("«Límite diario», in the row and in the notice", () => {
    const labels = FIELD_HELP.flatMap((e) => e.labels);
    expect(labels).toContain("Límite diario");
    expect(labels).not.toContain("Al día");
  });
});
