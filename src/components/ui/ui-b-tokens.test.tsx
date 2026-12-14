// specs/ui-amigable CA1 · DESIGN §6, §7 (dirección B, capa 1): one radius per role — 20 card, 16 field, pill for
// buttons, chips, filters and progress — and one depth recipe (border + shadow-soft). Switch on and progress are indigo.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
