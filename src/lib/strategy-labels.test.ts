import { describe, expect, it } from "vitest";
import {
  BLOCK_LABEL,
  convertField,
  FIELD_TYPES,
  fieldLabel,
  shownValue,
} from "@/lib/strategy-labels";
import { WRITABLE, type ChangeTable } from "@/lib/strategy-execute";

const TABLES = Object.keys(WRITABLE) as ChangeTable[];

describe("fieldLabel (specs/bucle-visible D6, S12)", () => {
  it("every writable key has a human label and a type; a missing one fails here", () => {
    for (const t of TABLES)
      for (const k of WRITABLE[t]) {
        expect(fieldLabel(t, k), `${t}.${k}`).not.toBe(k);
        expect(fieldLabel(t, k).trim(), `${t}.${k}`).not.toBe("");
        expect(FIELD_TYPES[t][k], `${t}.${k}`).toBeDefined();
      }
  });
  it("never shows a raw key, not even for an unknown one", () => {
    expect(fieldLabel("segments", "win_rate_target")).toBe("Win rate objetivo");
    expect(fieldLabel("segments", "not_a_field")).toBe("Otro campo");
    expect(fieldLabel("segments", "not_a_field")).not.toContain("_");
  });
  it("names each block in words", () => {
    expect(BLOCK_LABEL.icp_profiles).toBe("ICP");
    expect(BLOCK_LABEL.segments).toBe("Modelos de venta por segmento");
  });
});

describe("shownValue (E6)", () => {
  it("an empty value reads «Sin valor»; lists are joined; booleans in words", () => {
    expect(shownValue(null)).toBe("Sin valor");
    expect(shownValue("  ")).toBe("Sin valor");
    expect(shownValue([])).toBe("Sin valor");
    expect(shownValue(["ES", "PT"])).toBe("ES, PT");
    expect(shownValue(true)).toBe("Sí");
    expect(shownValue(false)).toBe("No");
    expect(shownValue(30)).toBe("30");
  });
});

describe("convertField (S8)", () => {
  it("converts the model's text to the type of the field", () => {
    expect(convertField("segments", "win_rate_target", "30")).toEqual({ ok: true, value: 30 });
    expect(convertField("segments", "acv_min", "12.500,5")).toEqual({ ok: false });
    expect(convertField("segments", "acv_min", "12500,5")).toEqual({ ok: true, value: 12500.5 });
    expect(convertField("icp_profiles", "countries", "ES; PT , FR")).toEqual({
      ok: true,
      value: ["ES", "PT", "FR"],
    });
    expect(convertField("products", "active", "false")).toEqual({ ok: true, value: false });
    expect(convertField("positioning", "need", "  Ahorrar tiempo ")).toEqual({
      ok: true,
      value: "Ahorrar tiempo",
    });
  });
  it("a value of the wrong type is refused, never guessed", () => {
    expect(convertField("segments", "win_rate_target", "treinta")).toEqual({ ok: false });
    expect(convertField("segments", "win_rate_target", "")).toEqual({ ok: false });
    expect(convertField("products", "active", "quizá")).toEqual({ ok: false });
    expect(convertField("segments", "nope", "1")).toEqual({ ok: false });
    expect(convertField("icp_profiles", "name", "   ")).toEqual({ ok: false });
  });
});

describe("ronda 2 · R4: amounts with a thousands separator are ambiguous (D11 of tope-puesta-en-marcha)", () => {
  it.each(["1.500", "1,500", "-2.000", "12,345"])("refuses %s", (raw) => {
    expect(convertField("products", "price", raw)).toEqual({ ok: false });
  });
  it.each([
    ["1500", 1500],
    ["1,5", 1.5],
    ["12.50", 12.5],
    ["0,25", 0.25],
  ])("keeps %s", (raw, n) => {
    expect(convertField("products", "price", raw)).toEqual({ ok: true, value: n });
  });
});
