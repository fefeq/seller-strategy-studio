// specs/tanda-flujos CA5, CA6: who can lift the EUR limit, and what each role is told.
import { describe, expect, it } from "vitest";
import { ASK_OWNER_LIMIT, LIMIT_ERROR, isLimitError, limitAdvice } from "@/lib/budget-copy";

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
