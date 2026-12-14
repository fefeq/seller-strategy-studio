// @vitest-environment node
// SDD-20261031-ux-legibility-contrast CA-9/10: one figure card and one panel, shared by every screen.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Inbox } from "lucide-react";
import { Empty, HealthDot, Kpi, Panel } from "@/components/page";

const ROOT = process.cwd();
function walk(dir: string, out: string[] = []) {
  for (const f of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, f);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (/\.tsx$/.test(f) && !/\.test\.tsx$/.test(f)) out.push(rel);
  }
  return out;
}

describe("CA-9 sin copias locales", () => {
  it("ninguna pantalla ni componente define su propio Kpi, Stat o Panel", () => {
    const offenders = walk("src").filter(
      (f) =>
        f !== "src/components/page.tsx" &&
        /^(?:export )?function (Kpi|Stat|Panel)\(/m.test(readFileSync(join(ROOT, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});

describe("CA-10 densidades de la tarjeta de cifra", () => {
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(Kpi, { label: "Etiqueta", value: "1.234", ...props } as never),
    );
  it("hero: la cifra grande de Inicio y Pipeline", () => {
    const h = render({ size: "hero" });
    expect(h).toContain("metric");
    expect(h).toContain("p-5");
  });
  it("normal: Métricas, finanzas y self-service", () => {
    const h = render({ size: "normal" });
    expect(h).toContain("metric");
    expect(h).toContain("break-words");
  });
  it("compact: Leads y presupuesto", () => {
    const h = render({ size: "compact" });
    expect(h).toContain("px-4 py-3");
    // D10 (V4): the small figure is metric-s (Space Grotesk 600, tabular), not a loose text-xl.
    expect(h).toContain("metric-s");
    expect(h).not.toContain("text-xl");
  });
  it("inline: sin tarjeta", () => {
    const h = render({ size: "inline" });
    expect(h).not.toContain("border");
    expect(h).toContain("metric-s");
    expect(h).not.toContain("font-mono");
  });
  it("pista opcional: solo se pinta si existe", () => {
    expect(render({ hint: "de 10" })).toContain("de 10");
    expect(render({})).not.toContain("text-muted-foreground");
  });
  it("tono de alerta: color de la cifra o de la pista", () => {
    expect(render({ tone: "signal" })).toContain("text-signal");
    expect(render({ tone: "alarm" })).toContain("text-state-alarm");
    expect(render({ tone: "alarm" })).not.toContain("text-signal");
    expect(render({ hint: "x", hintTone: "alarm" })).toContain("text-state-alarm");
    expect(render({ hint: "x", hintTone: "signal" })).toContain("text-signal");
  });
});

describe("CA1 ui-amigable: Kpi and Panel follow the card recipe of DESIGN §6", () => {
  for (const size of ["hero", "normal", "compact"] as const) {
    it(`Kpi ${size}: radius 20, border, card and soft shadow`, () => {
      const h = renderToStaticMarkup(
        createElement(Kpi, { label: "Etiqueta", value: "1", size } as never),
      );
      for (const k of ["rounded-2xl", "border", "bg-card", "shadow-soft"]) expect(h).toContain(k);
      expect(h).not.toContain("rounded-lg");
    });
  }
  it("Panel: radius 20, border, card and soft shadow", () => {
    const h = renderToStaticMarkup(createElement(Panel, { title: "T", children: "x" }));
    for (const k of ["rounded-2xl", "border", "bg-card", "shadow-soft"]) expect(h).toContain(k);
  });
  it("metric-s exists for the small figures of B", () => {
    expect(readFileSync(join(ROOT, "src/styles.css"), "utf8")).toContain("@utility metric-s {");
  });
});

describe("Panel", () => {
  it("pinta título, acción y contenido", () => {
    const h = renderToStaticMarkup(
      createElement(Panel, {
        title: "Título",
        action: createElement("a", { href: "#" }, "Ver"),
        children: "Cuerpo",
      }),
    );
    expect(h).toContain("Título");
    expect(h).toContain("Ver");
    expect(h).toContain("Cuerpo");
  });
});

describe("Panel: título de sección discreto", () => {
  it("usa section-title (14 px seminegrita), no text-2xl", () => {
    const h = renderToStaticMarkup(createElement(Panel, { title: "T", children: "x" }));
    expect(h).toContain("section-title");
    expect(h).not.toContain("text-2xl");
  });
});

describe("HealthDot: el riesgo es rojo de estado, nunca índigo", () => {
  it("rojo usa state-alarm", () => {
    const h = renderToStaticMarkup(createElement(HealthDot, { value: "red" }));
    expect(h).toContain("En riesgo");
    expect(h).toContain("bg-state-alarm");
    expect(h).not.toMatch(/text-red\b/);
  });
});

describe("Empty", () => {
  it("con ilustración (P3 revisado): la pieza decorativa en su pastel, título head y la acción", () => {
    const h = renderToStaticMarkup(
      createElement(
        Empty,
        {
          title: "Estás al día",
          illustration: "al-dia",
          action: createElement("button", null, "Preguntar"),
        },
        "Pregúntale a Nokko qué preparar.",
      ),
    );
    expect(h).toContain('aria-hidden="true"');
    expect(h).toContain("bg-area-1-soft");
    expect(h).toContain("rounded-2xl");
    expect(h).toMatch(/class="head[^"]*">Estás al día</);
    expect(h).toContain("Pregúntale a Nokko qué preparar.");
    expect(h).toContain("Preguntar");
  });
  it("solo con texto conserva la nota de siempre", () => {
    const h = renderToStaticMarkup(createElement(Empty, null, "Nada todavía."));
    expect(h).toBe(
      '<div class="border-t border-hairline py-8 text-sm text-ink-mid">Nada todavía.</div>',
    );
  });
  it("con título, ícono y acciones pinta todo, con el ícono acompañado de texto", () => {
    const h = renderToStaticMarkup(
      createElement(
        Empty,
        {
          title: "Sin leads",
          icon: Inbox,
          action: createElement("button", null, "Importar"),
          secondaryAction: createElement("button", null, "Crear a mano"),
        },
        "Importa un CSV o crea el primero.",
      ),
    );
    expect(h).toContain("Sin leads");
    expect(h).toContain("<svg");
    expect(h).toContain("Importa un CSV");
    expect(h).toContain("Importar");
    expect(h).toContain("Crear a mano");
  });
});
