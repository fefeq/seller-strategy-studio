// @vitest-environment node
// SDD-20261031-ux-palette-graphite: values, contrast and hand-written colors of the «Grafito e índigo» palette.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const css = read("src/styles.css");

function block(start: string, end: string) {
  const a = css.indexOf(start);
  const b = css.indexOf(end, a);
  return css.slice(a, b);
}
function tokens(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of src.matchAll(/^\s*--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/gm))
    out[m[1]] = m[2].toLowerCase();
  return out;
}
const light = tokens(block("/* Tema claro */", "/* Tema oscuro */"));
const darkOnly = tokens(block("/* Tema oscuro */", "@layer base"));
const dark = { ...light, ...darkOnly };

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const dist = (a: string, b: string) =>
  Math.hypot(
    ...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)),
  );

const THEMES = { claro: light, oscuro: dark } as const;
const BGS = ["paper", "paper-raised", "paper-sunk"] as const;

describe("CA-1 values of the palette (DESIGN §4, dirección B 2026-12-13)", () => {
  const expected = {
    claro: {
      paper: "#faf8f4",
      "paper-raised": "#ffffff",
      "paper-sunk": "#f1eee8",
      "paper-edge": "#f5f3ee",
      ink: "#14161a",
      "ink-mid": "#4b5058",
      "ink-faint": "#646a74",
      hairline: "#e7e3db",
      "hairline-firm": "#d3cec3",
      lime: "#3b45d6",
      "lime-foreground": "#ffffff",
      "lime-soft": "#e8eaff",
      blue: "#3b45d6",
      focus: "#3b45d6",
      "area-1": "#3b45d6",
      "area-1-soft": "#eceaff",
      "area-2": "#0e7490",
      "area-2-soft": "#e2f0f7",
      "area-3": "#8a3a8f",
      "area-3-soft": "#f3e6f3",
      "area-4": "#475569",
      "area-4-soft": "#f1eee8",
      "guide-soft": "#fbe9dc",
      coral: "#d9895f",
      "state-ok": "#0f7a46",
      "state-watch": "#8f5200",
      "state-alarm": "#c4261b",
      "series-1": "#14161a",
      "series-2": "#3b45d6",
      "series-3": "#0e7490",
      "series-4": "#c2410c",
      "series-5": "#7a7f89",
    },
    oscuro: {
      paper: "#101216",
      "paper-raised": "#171a20",
      "paper-sunk": "#0b0c0f",
      "paper-edge": "#1d2027",
      ink: "#eef0f3",
      "ink-mid": "#aab0bb",
      "ink-faint": "#8b919c",
      hairline: "#272b33",
      "hairline-firm": "#3b404b",
      lime: "#8e97ff",
      "lime-foreground": "#101216",
      "lime-soft": "#232852",
      blue: "#8e97ff",
      focus: "#8e97ff",
      "area-1": "#8e97ff",
      "area-1-soft": "#1f2449",
      "area-2": "#22d3ee",
      "area-2-soft": "#0e2a33",
      "area-3": "#e3a6e6",
      "area-3-soft": "#36203a",
      "area-4": "#a3b1c6",
      "area-4-soft": "#1d2027",
      "guide-soft": "#301f14",
      coral: "#d9895f",
      "state-ok": "#4ade80",
      "state-watch": "#fbbf24",
      "state-alarm": "#f87171",
      "series-1": "#eef0f3",
      "series-2": "#8e97ff",
      "series-3": "#22d3ee",
      "series-4": "#fb923c",
      "series-5": "#8b919c",
    },
  } as const;
  for (const [name, values] of Object.entries(expected)) {
    it(`tema ${name}`, () => {
      const theme = THEMES[name as keyof typeof THEMES];
      for (const [k, v] of Object.entries(values)) expect(theme[k], `--${k}`).toBe(v);
    });
  }
});

// Every surface text can sit on (DESIGN §4): the three papers, the soft row, the area pastels and the guide.
const TEXT_BGS = [
  ...BGS,
  "paper-edge",
  "area-1-soft",
  "area-2-soft",
  "area-3-soft",
  "area-4-soft",
  "guide-soft",
] as const;

describe("CA-2 text contrast ≥ 4,5:1", () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const bg of TEXT_BGS) {
      for (const fg of ["ink", "ink-mid", "ink-faint"]) {
        it(`${name}: ${fg} sobre ${bg}`, () => {
          expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
    for (const bg of [...BGS, "paper-edge"] as const) {
      for (const fg of ["blue", "state-ok", "state-watch", "state-alarm"]) {
        it(`${name}: ${fg} sobre ${bg}`, () => {
          expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
    it(`${name}: texto del botón sobre el acento`, () => {
      expect(contrast(theme["lime-foreground"], theme.lime)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: tinta y acento sobre el fondo suave del acento`, () => {
      expect(contrast(theme.ink, theme["lime-soft"])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.blue, theme["lime-soft"])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: alarma sobre su papel de alarma`, () => {
      expect(contrast(theme["state-alarm"], theme["paper-alarm"])).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("texto del botón destructivo sobre el estado «en riesgo», en claro y oscuro", () => {
    const fgLight = light["destructive-foreground"] ?? "#ffffff";
    expect(contrast(fgLight, light["state-alarm"])).toBeGreaterThanOrEqual(4.5);
    const m = css
      .slice(css.indexOf(".dark {"), css.indexOf("@layer base"))
      .match(/--destructive-foreground:\s*(#[0-9a-fA-F]{6})/);
    const fgDark = (m?.[1] ?? "#ffffff").toLowerCase();
    expect(contrast(fgDark, dark["state-alarm"])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("CA-8 area colors (B): legible on their pastel, never state, coral only decorative", () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const n of [1, 2, 3, 4]) {
      it(`${name}: area-${n} sobre area-${n}-soft ≥ 4,5:1 (icono con significado)`, () => {
        expect(contrast(theme[`area-${n}`], theme[`area-${n}-soft`])).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${name}: area-1 es el índigo de la marca (el agente y Tu día)`, () => {
      expect(theme["area-1"]).toBe(theme.lime);
    });
  }
  it("claro: icono blanco sobre area-2 lleno (ítem activo de la barra) ≥ 4,5:1", () => {
    expect(contrast(light["paper-raised"], light["area-2"])).toBeGreaterThanOrEqual(4.5);
  });
  it("ningún color de área es rojo, ámbar o verde de estado", () => {
    for (const theme of Object.values(THEMES))
      for (const n of [1, 2, 3, 4])
        for (const st of ["state-ok", "state-watch", "state-alarm"])
          expect(dist(theme[`area-${n}`], theme[st]), `area-${n} vs ${st}`).toBeGreaterThanOrEqual(
            60,
          );
  });
  it("coral no llega a 3:1: por eso nunca es texto, icono, borde ni chip", () => {
    expect(contrast(light.coral, light.paper)).toBeLessThan(3);
    const offenders = files
      .filter((f) => !f.endsWith("styles.css"))
      .filter((f) =>
        /\b(?:text|border|ring|outline|stroke|bg|fill|from|to|via)-coral\b/.test(
          readFileSync(join(ROOT, f), "utf8"),
        ),
      );
    expect(offenders).toEqual([]);
  });
});

describe("CA-3 accent contrast ≥ 3:1 (focus ring, active items)", () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const bg of ["paper", "paper-raised"] as const) {
      it(`${name}: acento y enfoque sobre ${bg}`, () => {
        expect(contrast(theme.lime, theme[bg])).toBeGreaterThanOrEqual(3);
        expect(contrast(theme.focus, theme[bg])).toBeGreaterThanOrEqual(3);
      });
    }
  }
});

function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, f);
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (/\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith(".gen.ts"))
      out.push(rel);
  }
  return out;
}
const files = walk("src");

describe("CA-4 the old lime is gone", () => {
  const OLD = [/c6f432/i, /8fbf00/i, /eefbc4/i, /26300b/i, /198,\s*244,\s*50/];
  for (const f of files) {
    it(f, () => {
      const src = readFileSync(join(ROOT, f), "utf8");
      for (const re of OLD) expect(re.test(src), `${f} ${re}`).toBe(false);
    });
  }
});

describe("CA-5 chart series", () => {
  for (const [name, theme] of Object.entries(THEMES)) {
    const series = [1, 2, 3, 4, 5].map((n) => theme[`series-${n}`]);
    it(`${name}: contraste ≥ 3:1 sobre los tres fondos`, () => {
      for (const s of series)
        for (const bg of BGS)
          expect(contrast(s, theme[bg]), `${s} sobre ${bg}`).toBeGreaterThanOrEqual(3);
    });
    it(`${name}: series distinguibles entre sí (distancia mínima de color)`, () => {
      for (let i = 0; i < series.length; i++)
        for (let j = i + 1; j < series.length; j++)
          expect(dist(series[i], series[j]), `${series[i]} vs ${series[j]}`).toBeGreaterThanOrEqual(
            60,
          );
    });
  }
});

// Hand-written colors are only allowed where CSS variables cannot reach (server HTML, browser metadata).
const ALLOWED_HAND_COLORS: Record<string, string> = {
  "src/lib/email.server.ts": "correo transaccional: los clientes de correo no leen variables CSS",
  "src/lib/daily-email.ts": "correo diario: los clientes de correo no leen variables CSS",
  "src/lib/error-page.ts": "página de error servida como HTML fijo, sin la hoja de estilos",
  "src/routes/__root.tsx": "color del navegador (meta theme-color)",
  "src/components/theme-toggle.tsx": "color de la barra del navegador al cambiar de tema",
  "src/components/ui/chart.tsx":
    "selectores de Recharts que apuntan a atributos de la librería, no a colores propios",
};

describe("CA-6 / CA-7 hand-written colors", () => {
  const HAND = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/;
  for (const f of files.filter((x) => !x.endsWith("styles.css"))) {
    if (ALLOWED_HAND_COLORS[f]) continue;
    it(`${f} no escribe colores a mano`, () => {
      const lines = readFileSync(join(ROOT, f), "utf8")
        .split("\n")
        .filter((l) => HAND.test(l));
      expect(lines, relative(ROOT, f)).toEqual([]);
    });
  }
  it("la lista de excepciones solo contiene archivos que existen", () => {
    for (const f of Object.keys(ALLOWED_HAND_COLORS))
      expect(() => statSync(join(ROOT, f))).not.toThrow();
  });
  it("correos, página de error, color del navegador y manifiesto usan la paleta nueva", () => {
    const OLD_HEX = /#fafaf7|#fafafa|#0f1115|#1a1a1a|#c8102e|#6b6b6b|#f3f2ee|#262320|#111\b/i;
    for (const f of [
      "src/lib/email.server.ts",
      "src/lib/daily-email.ts",
      "src/lib/error-page.ts",
      "src/routes/__root.tsx",
      "src/components/theme-toggle.tsx",
      "public/manifest.webmanifest",
      "public/favicon.svg",
    ]) {
      const src = read(f);
      const withoutFaviconBg =
        f === "public/favicon.svg" ? src.replace(/<rect[^>]*fill="#0f1115"[^>]*>/, "") : src;
      expect(OLD_HEX.test(withoutFaviconBg), f).toBe(false);
    }
    expect(read("src/routes/__root.tsx")).toContain('"#f6f6f4"');
    expect(read("src/routes/__root.tsx")).toContain('"#101216"');
    expect(read("public/manifest.webmanifest")).toContain("#f6f6f4");
    expect(read("public/favicon.svg")).toContain('stroke="#8e97ff"');
  });
});

// specs/avisos-cupo: the pause notice writes «En pausa» in state-watch over paper-edge, in both themes.
describe("avisos-cupo: the pause notice", () => {
  for (const [name, theme] of Object.entries(THEMES))
    it(`${name}: state-watch sobre paper-edge ≥ 4,5:1`, () => {
      expect(contrast(theme["state-watch"], theme["paper-edge"])).toBeGreaterThanOrEqual(4.5);
    });
});

// specs/ui-amigable CA1 · DESIGN §3, §6: one radius per role and one depth recipe, without the global card rule.
describe("CA-9 the stylesheet of direction B", () => {
  it("the global `.rounded-lg.border.bg-card` rule is gone (cards carry their own recipe)", () => {
    expect(css).not.toMatch(/\.rounded-(?:lg|xl)\.border\.bg-card/);
  });
  it("only the four weights in use are loaded: Space Grotesk 600, DM Sans 400/500/600", () => {
    const fonts = [...css.matchAll(/@import "@fontsource\/([a-z-]+)\/(\d+)\.css"/g)].map(
      (m) => `${m[1]} ${m[2]}`,
    );
    expect(fonts.sort()).toEqual(
      ["dm-sans 400", "dm-sans 500", "dm-sans 600", "space-grotesk 600"].sort(),
    );
  });
  it("the «Edición» utilities without a role are gone and the B ones exist", () => {
    for (const gone of [
      "lede-xl",
      "lede-l",
      "lede-m",
      "figure",
      "figure-s",
      "smallcaps",
      "kicker",
      "note",
      "evidence",
    ])
      expect(css, gone).not.toMatch(new RegExp(`@utility ${gone} \\{`));
    for (const role of ["display", "lede", "metric-s", "metric", "page-title", "eyebrow"])
      expect(css, role).toMatch(new RegExp(`@utility ${role} \\{`));
  });
  it("display is 32/38 and 44/48 from md; lede is 16/24 ink-mid; metric-s is 20/26", () => {
    const util = (n: string) =>
      css.slice(css.indexOf(`@utility ${n} {`), css.indexOf("\n}", css.indexOf(`@utility ${n} {`)));
    expect(util("display")).toMatch(/font-size: 32px;\s*line-height: 38px;/);
    expect(util("display")).toMatch(/font-size: 44px;\s*line-height: 48px;/);
    expect(util("display")).toContain("letter-spacing: -0.025em");
    expect(util("lede")).toMatch(/font-size: 16px;\s*line-height: 24px;/);
    expect(util("lede")).toContain("var(--color-ink-mid)");
    expect(util("metric-s")).toMatch(/font-size: 20px;\s*line-height: 26px;/);
  });
  it("no screen still uses a removed utility (in a class string)", () => {
    const GONE = /^(?:lede-xl|lede-l|lede-m|figure|figure-s|smallcaps|kicker|note|evidence)$/;
    const offenders = files
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) =>
        readFileSync(join(ROOT, f), "utf8")
          .split("\n")
          .filter((l) => /className|cn\(|cva\(/.test(l))
          .flatMap(
            (l) => l.replace(/\b(?:role|aria-[a-z]+)="[^"]*"/g, "").match(/"[^"]*"|`[^`]*`/g) ?? [],
          )
          .filter((str) =>
            str
              .slice(1, -1)
              .split(/\s+/)
              .some((t) => GONE.test(t.replace(/^[a-z0-9-]+:/, ""))),
          )
          .map((str) => `${f}: ${str}`),
      );
    expect(offenders).toEqual([]);
  });
  it("the guard catches a removed utility", () => {
    const l = '<p className="kicker mt-1">x</p>';
    expect((l.match(/"[^"]*"/g) ?? []).some((x) => x.includes("kicker"))).toBe(true);
  });
  it("--shadow-soft has a light and a dark value, and the utility reads the variable", () => {
    const lightBlock = block("/* Tema claro */", "/* Tema oscuro */");
    const darkBlock = block("/* Tema oscuro */", "@layer base");
    expect(lightBlock).toContain(
      "--shadow-soft: 0 1px 2px rgb(20 22 26 / 0.05), 0 8px 24px rgb(20 22 26 / 0.06);",
    );
    expect(darkBlock).toContain(
      "--shadow-soft: 0 1px 2px rgb(0 0 0 / 0.5), 0 8px 24px rgb(0 0 0 / 0.4);",
    );
    expect(css).toMatch(/@utility shadow-soft \{\s*box-shadow: var\(--shadow-soft\);/);
  });
  it("area, guide and coral tokens reach Tailwind as colors", () => {
    for (const t of [
      "area-1",
      "area-1-soft",
      "area-2",
      "area-2-soft",
      "area-3",
      "area-3-soft",
      "area-4",
      "area-4-soft",
      "guide-soft",
      "coral",
    ])
      expect(css, t).toContain(`--color-${t}: var(--${t});`);
  });
});
