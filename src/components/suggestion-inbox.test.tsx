// Pure helpers of a suggestion row. The screen behaviour of /inbox (book, deck, shortcuts, forms, causal chain) is
// tested over the whole queue in src/components/queue/queue-view.test.tsx. Fictional data.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: undefined }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/lib/agent.functions", () => ({ refreshSuggestions: vi.fn() }));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: vi.fn() }) }));

import { ageLabel, areaLabel, recordRef } from "@/components/suggestions";
import { closedLabels } from "@/components/suggestion-board";

describe("pure helpers", () => {
  it("ageLabel is short and never negative", () => {
    const now = new Date("2026-11-26T12:00:00Z");
    expect(ageLabel("2026-11-26T11:30:00Z", now)).toBe("ahora");
    expect(ageLabel("2026-11-26T07:00:00Z", now)).toBe("5 h");
    expect(ageLabel("2026-11-23T12:00:00Z", now)).toBe("3 d");
    expect(ageLabel("2026-11-05T12:00:00Z", now)).toBe("3 sem");
    expect(ageLabel("2026-08-01T12:00:00Z", now)).toBe("3 meses");
    expect(ageLabel("2026-12-01T12:00:00Z", now)).toBe("ahora");
  });
  it("recordRef reads an account or a deal from the link, not other routes", () => {
    expect(recordRef("/accounts/a1?tab=signals")).toEqual({ table: "accounts", id: "a1" });
    expect(recordRef("/deals?deal=d9")).toEqual({ table: "deals", id: "d9" });
    expect(recordRef("/accounts/assignment")).toBeNull();
    expect(recordRef("/deals")).toBeNull();
    expect(recordRef(null)).toBeNull();
  });
  it("areaLabel names the screen when there is no record", () => {
    expect(areaLabel({ link: "/leads", strategy: null })).toBe("Leads");
    expect(areaLabel({ link: null, strategy: null })).toBeNull();
  });
});

describe("closed counts of Equipo", () => {
  it("uses the singular for one", () => {
    expect(closedLabels({ done: 1, solved: 1, dismissed: 1 })).toEqual({
      done: "1 hecha",
      solved: "1 resuelta sola",
      dismissed: "1 descartada",
    });
    expect(closedLabels({ done: 0, solved: 2, dismissed: 3 })).toEqual({
      done: "0 hechas",
      solved: "2 resueltas solas",
      dismissed: "3 descartadas",
    });
  });
});
