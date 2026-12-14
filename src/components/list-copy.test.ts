// specs/ui-amigable capa 4: «ACCIONES» and «MOVER A…» in capitals leave the cards for «Más acciones»; the Forecast
// figure of Métricas never splits an amount across two lines.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("capa 4 copy", () => {
  it("row and card triggers say «Más acciones», not in capitals", () => {
    for (const file of ["src/components/quick-actions.tsx", "src/components/move-menu.tsx"]) {
      const src = read(file);
      expect(src).toContain("Más acciones");
      expect(src).not.toContain("uppercase");
    }
    expect(read("src/routes/_authenticated/deals.tsx")).not.toContain("Usa «Mover a…»");
  });
  it("V5: no «+» typed as text in «Nuevo deal» and «Nuevo lead»", () => {
    for (const file of [
      "src/components/new-deal.tsx",
      "src/components/leads/lead-dialogs.tsx",
      "src/components/account/calls-deals-tabs.tsx",
      "src/routes/_authenticated/leads.index.tsx",
    ])
      expect(read(file)).not.toMatch(/\+ Nuevo (deal|lead)/);
  });
  it("V6: the buttons of the Sugerencias empty are the default size", () => {
    const src = read("src/components/queue/queue-view.tsx");
    const empty = src.slice(src.indexOf('illustration="al-dia"'));
    expect(empty.slice(0, empty.indexOf("</Empty>"))).not.toContain('size="sm"');
  });
});
