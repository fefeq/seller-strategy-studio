// specs/tope-puesta-en-marcha D7, D11: what is accepted as a monthly AI cap. No network.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { parseAiLimit } from "./ai-limit";

const INVALID = { error: "Escribe un importe en US$, por ejemplo 20." };
const AMBIGUOUS = { error: "Escribe el monto sin separador de miles, por ejemplo 1500." };

describe("parseAiLimit", () => {
  it.each([
    ["", null],
    ["  ", null],
    ["0", 0],
    [" 20 ", 20],
    ["12,5", 12.5],
    ["12.50", 12.5],
    ["1500", 1500],
    ["0.125", 0.125],
    ["0,125", 0.125],
    ["12.3456", 12.3456],
  ])("accepts «%s»", (text, value) => {
    expect(parseAiLimit(text)).toEqual({ value });
  });

  it.each(["abc", "-5", "1e3", "0x10", "Infinity", ".5", "5.", "+5", "1 500", "9".repeat(400)])(
    "refuses «%s»",
    (text) => {
      expect(parseAiLimit(text)).toEqual(INVALID);
    },
  );

  it.each(["1.500", "1,500", "20.000", "1.500.000", "1.500,50"])(
    "refuses «%s» as ambiguous",
    (text) => {
      expect(parseAiLimit(text)).toEqual(AMBIGUOUS);
    },
  );
});
