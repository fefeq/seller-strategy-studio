// specs/ui-amigable CA1 · DESIGN §9 (D5): the six hand-made SVG pieces. Colors only through tokens (no hex, so the
// dark theme works by itself), the closed shape vocabulary, one small coral spark at most, hidden from assistive tech.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Illustration } from "@/components/illustrations";
import { ILLUSTRATIONS, type IllustrationFormat } from "@/components/illustrations/catalog";

const DIR = join(process.cwd(), "src/components/illustrations");
const sources = readdirSync(DIR)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
  .map((f) => ({ f, src: readFileSync(join(DIR, f), "utf8") }));

const FORMATS: Record<IllustrationFormat, string> = {
  vacio: "0 0 240 160",
  banda: "0 0 640 120",
  cuadro: "0 0 88 88",
};
const ALLOWED_FILLS = new Set([
  "var(--illustration-base)",
  "var(--area-1)",
  "var(--area-2)",
  "var(--area-3)",
  "var(--coral)",
]);
const render = (name: (typeof ILLUSTRATIONS)[number], format: IllustrationFormat) =>
  renderToStaticMarkup(createElement(Illustration, { name, format }));

describe("illustrations: colors only through tokens", () => {
  it("there are source files to check", () => {
    expect(sources.length).toBeGreaterThan(0);
  });
  for (const { f, src } of sources) {
    it(`${f} has no hand-written color`, () => {
      expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(src).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab)\(/);
    });
  }
  it("the guard catches a hex fill", () => {
    expect('<circle fill="#3b45d6" />').toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe("illustrations: the six pieces of diseno.md", () => {
  it("exactly the six named pieces", () => {
    expect([...ILLUSTRATIONS].sort()).toEqual(
      ["al-dia", "cuentas", "dia", "guia", "leads", "pipeline"].sort(),
    );
  });

  for (const name of ILLUSTRATIONS) {
    for (const format of Object.keys(FORMATS) as IllustrationFormat[]) {
      describe(`${name} · ${format}`, () => {
        const h = render(name, format);
        it("is decorative: aria-hidden and not focusable, no title or text", () => {
          expect(h).toMatch(/^<svg[^>]*aria-hidden="true"/);
          expect(h).toMatch(/^<svg[^>]*focusable="false"/);
          expect(h).not.toMatch(/<(text|title|desc|image|foreignObject)\b/);
        });
        it(`uses the ${format} canvas`, () => {
          expect(h).toContain(`viewBox="${FORMATS[format]}"`);
          if (format === "banda") expect(h).toContain('preserveAspectRatio="xMidYMid slice"');
        });
        it("fills only with paper-raised, area-1/2/3 and coral; no gradient, shadow or opacity", () => {
          const fills = [...h.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]);
          for (const v of fills) if (v !== "none") expect(ALLOWED_FILLS.has(v), v).toBe(true);
          expect(h).not.toMatch(/Gradient|<filter|opacity|<mask/);
        });
        it("3 or 4 shapes plus at most one small coral spark", () => {
          const shapes = h.match(/<(circle|rect|path|polygon)\b/g) ?? [];
          const coral = h.match(/="var\(--coral\)"/g) ?? [];
          expect(coral.length).toBeLessThanOrEqual(1);
          expect(shapes.length - coral.length).toBeGreaterThanOrEqual(3);
          expect(shapes.length - coral.length).toBeLessThanOrEqual(4);
        });
        it("the coral spark is small (≤ 12 % of the height)", () => {
          const m = h.match(/<circle[^>]*r="([\d.]+)"[^>]*fill="var\(--coral\)"/);
          if (m) expect(Number(m[1]) * 2).toBeLessThanOrEqual(160 * 0.12);
        });
        it("only the brace curve is a stroke, with round caps", () => {
          for (const m of h.matchAll(/<[a-z]+\b[^>]*stroke="var[^>]*>/g)) {
            expect(m[0]).toMatch(/^<path/);
            expect(m[0]).toContain('stroke-linecap="round"');
          }
        });
      });
    }
  }
});

describe("D10 (V7, V8, V9)", () => {
  it("the base shape uses --illustration-base (white in light, hairline-firm in dark)", () => {
    expect(render("dia", "vacio")).toContain('fill="var(--illustration-base)"');
    const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");
    const light = css.slice(css.indexOf("/* Tema claro */"), css.indexOf("/* Tema oscuro */"));
    const dark = css.slice(css.indexOf("/* Tema oscuro */"), css.indexOf("@layer base"));
    expect(light).toContain("--illustration-base: var(--paper-raised);");
    expect(dark).toContain("--illustration-base: var(--hairline-firm);");
  });
  it("al-dia: three cards of the same width moved diagonally (~12 right, ~14 up)", () => {
    const rects = [
      ...render("al-dia", "vacio").matchAll(
        /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g,
      ),
    ].map((m) => m.slice(1).map(Number));
    expect(rects).toHaveLength(3);
    expect(new Set(rects.map((r) => r[2])).size).toBe(1);
    expect(new Set(rects.map((r) => r[3])).size).toBe(1);
    for (let i = 1; i < 3; i++) {
      expect(rects[i - 1][0] - rects[i][0]).toBeCloseTo(12, 0);
      expect(rects[i][1] - rects[i - 1][1]).toBeCloseTo(14, 0);
    }
  });
});
