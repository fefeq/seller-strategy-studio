// specs/ui-amigable CA1 · DESIGN §6, §7 (dirección B, capa 1): one radius per role — 20 card, 16 field, pill for
// buttons, chips, filters and progress — and one depth recipe (border + shadow-soft). Switch on and progress are indigo.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { NativeSelect } from "@/components/native-select";

const cls = (el: Element | null | undefined) => (el?.className ?? "").toString().split(/\s+/);

describe("Button: pill", () => {
  it("every variant and size is a pill; the outline one is white with the soft shadow", () => {
    render(
      <>
        <Button>Principal</Button>
        <Button size="sm" variant="outline">
          Secundaria
        </Button>
        <Button variant="ghost">Fantasma</Button>
      </>,
    );
    for (const name of ["Principal", "Secundaria", "Fantasma"])
      expect(cls(screen.getByRole("button", { name }))).toContain("rounded-full");
    const outline = cls(screen.getByRole("button", { name: "Secundaria" }));
    expect(outline).toContain("bg-card");
    expect(outline).toContain("shadow-soft");
    expect(outline).not.toContain("rounded-md");
  });
  it("V9: disabled in dark sits on paper-edge with ink-faint, never sunk into paper-sunk", () => {
    render(
      <>
        <Button disabled>Enviar</Button>
        <Button disabled variant="outline">
          Otra
        </Button>
      </>,
    );
    for (const name of ["Enviar", "Otra"]) {
      const c = cls(screen.getByRole("button", { name }));
      expect(c).toContain("dark:disabled:bg-paper-edge");
      expect(c).toContain("disabled:text-ink-faint");
    }
  });
  it("the primary is indigo, never filled ink", () => {
    render(<Button>Guardar</Button>);
    const c = cls(screen.getByRole("button", { name: "Guardar" }));
    expect(c).toContain("bg-accent-brand");
    expect(c).not.toContain("bg-ink");
  });
});

describe("Card: radius 20 + border + shadow-soft, always together", () => {
  it("Card", () => {
    const { container } = render(<Card>x</Card>);
    const c = cls(container.firstElementChild);
    for (const k of ["rounded-2xl", "border", "bg-card", "shadow-soft"]) expect(c).toContain(k);
    expect(c).not.toContain("shadow-xs");
  });
});

describe("Fields: radius 16", () => {
  it("Input, Textarea and NativeSelect", () => {
    render(
      <>
        <Input aria-label="Nombre" />
        <Textarea aria-label="Notas" />
        <NativeSelect aria-label="Etapa">
          <option>Uno</option>
        </NativeSelect>
      </>,
    );
    expect(cls(screen.getByRole("textbox", { name: "Nombre" }))).toContain("rounded-xl");
    expect(cls(screen.getByRole("textbox", { name: "Notas" }))).toContain("rounded-xl");
    const select = cls(screen.getByRole("combobox", { name: "Etapa" }));
    expect(select).toContain("rounded-xl");
    expect(select).toContain("border-hairline-firm");
    expect(select).toContain("bg-card");
  });
});

describe("Badge, ToggleGroup: pills", () => {
  it("Badge is a pill on the indigo pastel by default", () => {
    render(<Badge>3</Badge>);
    const c = cls(screen.getByText("3"));
    expect(c).toContain("rounded-full");
    expect(c).toContain("bg-accent-brand-soft");
  });
  it("ToggleGroup items are pills; the active one is indigo pastel with an indigo border", () => {
    render(
      <ToggleGroup type="single" value="a" aria-label="Vista">
        <ToggleGroupItem value="a">Tarjetas</ToggleGroupItem>
        <ToggleGroupItem value="b">Tabla</ToggleGroupItem>
      </ToggleGroup>,
    );
    const on = cls(screen.getByRole("radio", { name: "Tarjetas" }));
    expect(on).toContain("rounded-full");
    expect(on).toContain("data-[state=on]:bg-accent-brand-soft");
    expect(on).toContain("data-[state=on]:border-accent-brand");
  });
});

describe("Switch and Progress (D9)", () => {
  it("Switch on is indigo, not ink", () => {
    render(<Switch aria-label="Avisos" checked onCheckedChange={() => {}} />);
    const c = cls(screen.getByRole("switch", { name: "Avisos" }));
    expect(c).toContain("data-[state=checked]:bg-accent-brand");
    expect(c).not.toContain("data-[state=checked]:bg-primary");
  });
  it("Progress: paper-sunk track, indigo fill, pill", () => {
    const { container } = render(<Progress value={40} aria-label="Uso" />);
    const track = container.firstElementChild;
    expect(cls(track)).toContain("bg-paper-sunk");
    expect(cls(track)).toContain("rounded-full");
    expect(cls(track?.firstElementChild)).toContain("bg-accent-brand");
  });
});

// specs/ui-amigable D10 (V2, V3): one radius per role and one depth recipe. A bordered box in the primitives is 16
// (field, menu) or 20 (card, dialog, popover), never the old md/lg; the only shadow is shadow-soft.
describe("primitives: no old radius on bordered boxes, no loose shadows", () => {
  const DIR = join(process.cwd(), "src/components/ui");
  const strings = readdirSync(DIR)
    .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
    .flatMap((f) =>
      (readFileSync(join(DIR, f), "utf8").match(/"[^"\n]*"|`[^`]*`/g) ?? []).map((s) => ({
        f,
        toks: s.slice(1, -1).split(/\s+/),
      })),
    );
  const bare = (t: string) => t.replace(/^(?:[a-z0-9-]+:|\[[^\]]+\]:|group-[^:]+:)+/, "");
  it("no rounded-md or rounded-lg together with a border", () => {
    const bad = strings
      .filter(({ toks }) =>
        toks
          .map(bare)
          .some(
            (t) =>
              /^border(?:-[a-z]+)?$/.test(t) &&
              !/^border-(?:[trblxy]|0|none|transparent|collapse)$/.test(t),
          ),
      )
      .filter(({ toks }) => toks.map(bare).some((t) => t === "rounded-md" || t === "rounded-lg"))
      .map(({ f, toks }) => `${f}: ${toks.join(" ").slice(0, 80)}`);
    expect(bad).toEqual([]);
  });
  it("no shadow-sm, shadow, shadow-md, shadow-lg or shadow-xl", () => {
    const bad = strings
      .filter(({ toks }) => toks.map(bare).some((t) => /^shadow(?:-(?:sm|md|lg|xl|2xl))?$/.test(t)))
      .map(({ f, toks }) => `${f}: ${toks.join(" ").slice(0, 80)}`);
    expect(bad).toEqual([]);
  });
  it("the radius scale is remapped: sm 4, md and lg 16, xl 16, 2xl and 3xl 20", () => {
    const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");
    for (const [k, v] of [
      ["sm", 4],
      ["md", 16],
      ["lg", 16],
      ["xl", 16],
      ["2xl", 20],
      ["3xl", 20],
    ])
      expect(css, String(k)).toContain(`--radius-${k}: ${v}px;`);
  });
});

describe("Checkbox and Label (V5, V6)", () => {
  it("Checkbox checked is indigo", () => {
    render(<Checkbox aria-label="Sí" checked />);
    const c = cls(screen.getByRole("checkbox", { name: "Sí" }));
    expect(c).toContain("data-[state=checked]:bg-accent-brand");
    expect(c).not.toContain("data-[state=checked]:bg-primary");
  });
  it("Label is DM Sans 500 ink-mid, no uppercase or tracking", () => {
    render(<Label>Nombre</Label>);
    const c = cls(screen.getByText("Nombre"));
    expect(c).toContain("font-medium");
    expect(c).toContain("text-ink-mid");
    expect(c).not.toContain("uppercase");
    expect(c.some((x) => x.startsWith("tracking-"))).toBe(false);
  });
});

describe("Tabs in pills (V2)", () => {
  it("the list and the triggers are pills, without shadow-sm", () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Uno</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    expect(cls(screen.getByRole("tablist"))).toContain("rounded-full");
    const t = cls(screen.getByRole("tab", { name: "Uno" }));
    expect(t).toContain("rounded-full");
    expect(t.some((x) => /shadow-sm$/.test(x))).toBe(false);
  });
});
