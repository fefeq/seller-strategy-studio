// specs/tanda-flujos CA5, CA6: who can lift the EUR limit, and what each role is told.
import { describe, expect, it } from "vitest";
import {
  ASK_OWNER_LIMIT,
  LIMIT_ERROR,
  aiResumeLine,
  isLimitError,
  limitAdvice,
} from "@/lib/budget-copy";

describe("budget-copy", () => {
  it("recognises the stored reading error, old and new wording", () => {
    expect(isLimitError(LIMIT_ERROR)).toBe(true);
    expect(
      isLimitError(
        "Has llegado al límite mensual de gasto en fuentes. Súbelo en Conexiones o espera al mes que viene.",
      ),
    ).toBe(true);
    expect(isLimitError("La web no responde.")).toBe(false);
    expect(isLimitError(null)).toBe(false);
  });
  it("Owner is sent to the limit; anyone else is told whom to ask", () => {
    expect(limitAdvice(true)).toEqual({ owner: true, text: "Súbelo en Conexiones." });
    expect(limitAdvice(false)).toEqual({ owner: false, text: ASK_OWNER_LIMIT });
    expect(ASK_OWNER_LIMIT).toBe("Pídele al Owner que suba el límite.");
  });
});

// specs/ui-amigable D15 · V8: the AI cap is monthly (calendar month in UTC, ai-budget.ts); say when it resumes only
// when the pause really comes from the cap and the cap exists. Never an estimated date.
describe("aiResumeLine (V8)", () => {
  const now = new Date("2026-12-14T10:00:00Z");
  it("paused by a monthly cap that exists: the 1st of next month", () => {
    expect(aiResumeLine({ paused: true, readFailed: false, limit: 50 }, now)).toBe(
      "Se reanuda el 1 de enero.",
    );
    expect(
      aiResumeLine({ paused: true, readFailed: false, limit: 0 }, new Date("2026-03-31T23:30:00Z")),
    ).toBe("Se reanuda el 1 de abril.");
  });
  it("no cap, an unread spend or no pause: nothing", () => {
    expect(aiResumeLine({ paused: true, readFailed: false, limit: null }, now)).toBeNull();
    expect(aiResumeLine({ paused: true, readFailed: true, limit: 50 }, now)).toBeNull();
    expect(aiResumeLine({ paused: false, readFailed: false, limit: 50 }, now)).toBeNull();
    expect(aiResumeLine(undefined, now)).toBeNull();
  });
});
