import { describe, expect, it } from "vitest";
import { similarOrg, twinNotice } from "./org-match";

const mine = [
  { org_id: "1", name: "POSTIN", website: null },
  { org_id: "2", name: "Veta-i", website: "https://veta-i.com" },
  { org_id: "3", name: "Cliente Beta", website: null, archived: true },
];

describe("Empresa parecida al crear", () => {
  it("finds the same company by name regardless of case and suffix", () => {
    expect(similarOrg({ name: "Postin S.L." }, mine)?.org.org_id).toBe("1");
  });
  it("finds it by web too", () => {
    expect(similarOrg({ name: "Otra", website: "www.veta-i.com" }, mine)?.org.org_id).toBe("2");
  });
  it("includes archived companies", () => {
    expect(similarOrg({ name: "cliente beta" }, mine)?.org.org_id).toBe("3");
  });
  it("says nothing for a new name", () => {
    expect(similarOrg({ name: "Acme Logistics" }, mine)).toBeNull();
  });
});

describe("twinNotice: el aviso dice por qué se parece y qué hace cada botón", () => {
  const postin = { org_id: "p", name: "Postin", website: "https://www.postinapp.com" };
  it("same web: names the web and makes clear that entering creates nothing", () => {
    const n = twinNotice(
      { name: "Postin v4", website: "postinapp.com" },
      { org: postin, same: true },
    );
    expect(n.text).toBe(
      "Ya tienes «Postin», que usa la misma web (postinapp.com). Si es la misma empresa, entra en ella: no se creará ninguna nueva. Si es otra, créala.",
    );
    expect(n.createLabel).toBe("Crear «Postin v4» como empresa nueva");
    expect(n.enterLabel).toBe("No crear: ir a «Postin»");
    expect(n.enteredToast).toBe("No se creó ninguna empresa nueva: estás en «Postin».");
  });
  it("same or similar name without a shared web", () => {
    expect(twinNotice({ name: "POSTIN S.L." }, { org: postin, same: true }).text).toContain(
      "tiene el mismo nombre",
    );
    expect(twinNotice({ name: "Postin v4" }, { org: postin, same: false }).text).toContain(
      "tiene un nombre parecido",
    );
  });
  it("archived twin: the button says it recovers it, still without creating", () => {
    const n = twinNotice({ name: "Cliente Beta" }, { org: { ...mine[2]! }, same: true });
    expect(n.text).toContain("«Cliente Beta» (archivada)");
    expect(n.enterLabel).toBe("No crear: recuperar «Cliente Beta» (archivada)");
  });
});
