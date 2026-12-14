// specs/ui-amigable CA2 · diseno.md §1 «Barra lateral» and «Iconos de la barra» (Varo, D11). Rewritten from Ronda 2A to
// the B contract with at least the same assertions (S4): every route survives, flags stay, one icon per destination.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AGENT_ICON,
  NAV,
  NAV_GROUPS,
  NAV_GROUPS_KEY,
  NAV_ICONS,
  groupOpen,
  openOnArrival,
  readOpenGroups,
  saveOpenGroups,
  visibleItems,
} from "./nav";
import { paletteItems } from "./palette";

const g = (k: string) => NAV_GROUPS.find((x) => x.key === k)!;
const tos = (k: string) => g(k).items.map((i) => i.to);

describe("Barra B: cuatro grupos (diseno.md §1)", () => {
  it("has Tu día, Vender, Tu estrategia and Ajustes in that order, without «Más»", () => {
    expect(NAV_GROUPS.map((x) => x.key)).toEqual(["day", "sell", "strategy", "settings"]);
    expect(NAV_GROUPS.map((x) => x.title)).toEqual([
      "Tu día",
      "Vender",
      "Tu estrategia",
      "Ajustes",
    ]);
    expect(NAV_GROUPS.some((x) => x.title === "Más")).toBe(false);
  });

  it("places the 26 entries exactly as Maga mapped them", () => {
    expect(tos("day")).toEqual(["/home", "/inbox", "/approvals"]);
    expect(tos("sell")).toEqual([
      "/accounts",
      "/leads",
      "/deals",
      "/people",
      "/replies",
      "/discoveries",
    ]);
    expect(tos("strategy")).toEqual([
      "/strategy",
      "/plays",
      "/metrics",
      "/products",
      "/hub",
      "/abm",
      "/advisor",
      "/cycle",
      "/debates",
      "/theory-u",
    ]);
    expect(tos("settings")).toEqual([
      "/company",
      "/team",
      "/integrations",
      "/connect",
      "/memory",
      "/onboarding",
      "/setup",
    ]);
    expect(NAV).toHaveLength(26);
    expect(new Set(NAV.map((i) => i.to)).size).toBe(26);
  });

  it("keeps every label of the old catalogue (no entry lost or renamed)", () => {
    expect(NAV.map((i) => i.label).sort()).toEqual(
      [
        "Inicio",
        "Sugerencias",
        "Aprobaciones",
        "Cuentas",
        "Leads",
        "Pipeline",
        "Personas",
        "Respuestas",
        "Descubiertos",
        "Estrategia GTM",
        "Plays",
        "Métricas",
        "Productos",
        "Conocimiento",
        "ABM y partners",
        "Asesor GTM",
        "Ciclo GTM",
        "Debates",
        "Theory U",
        "Empresa",
        "Equipo",
        "Conexiones",
        "Conectar asistentes",
        "Memoria",
        "Puesta en marcha",
        "Configuración",
      ].sort(),
    );
  });

  it("Tu día and Vender are fixed; Tu estrategia folds and starts open; Ajustes folds and starts closed", () => {
    expect([g("day").collapsible, g("day").defaultOpen]).toEqual([false, true]);
    expect([g("sell").collapsible, g("sell").defaultOpen]).toEqual([false, true]);
    expect([g("strategy").collapsible, g("strategy").defaultOpen]).toEqual([true, true]);
    expect([g("settings").collapsible, g("settings").defaultOpen]).toEqual([true, false]);
  });

  it("each group gives its colour to the 28 px circle: area-1, area-2, area-3, area-4", () => {
    expect(NAV_GROUPS.map((x) => x.area)).toEqual([1, 2, 3, 4]);
  });
});

describe("Flags intact (CA2)", () => {
  it("only Asesor GTM is leadersOnly, and a non-leader does not see it", () => {
    expect(NAV.filter((i) => i.leadersOnly).map((i) => i.to)).toEqual(["/advisor"]);
    expect(visibleItems(g("strategy"), false).some((i) => i.to === "/advisor")).toBe(false);
    expect(visibleItems(g("strategy"), true).some((i) => i.to === "/advisor")).toBe(true);
  });
  it("only Ciclo GTM, Debates and Theory U are advancedOnly, hidden until advanced mode", () => {
    const adv = ["/cycle", "/debates", "/theory-u"];
    expect(NAV.filter((i) => i.advancedOnly).map((i) => i.to)).toEqual(adv);
    expect(visibleItems(g("strategy"), true).some((i) => adv.includes(i.to))).toBe(false);
    for (const to of adv)
      expect(visibleItems(g("strategy"), true, true).map((i) => i.to)).toContain(to);
    expect(visibleItems(g("strategy"), false, true).some((i) => i.to === "/advisor")).toBe(false);
  });
  it("keeps Puesta en marcha and Configuración out of the sidebar but in ⌘K", () => {
    expect(NAV.filter((i) => i.paletteOnly).map((i) => i.to)).toEqual(["/onboarding", "/setup"]);
    const sidebar = NAV_GROUPS.flatMap((x) => visibleItems(x, true, true)).map((i) => i.to);
    expect(sidebar).toHaveLength(24);
    expect(sidebar).not.toContain("/onboarding");
    expect(sidebar).not.toContain("/setup");
    const palette = NAV_GROUPS.flatMap((x) => paletteItems(x, false)).map((i) => i.to);
    expect(palette).toContain("/onboarding");
    expect(palette).toContain("/setup");
  });
  it("lists Plays for every member, and the ⌘K palette reads the same list (CA-7)", () => {
    const item = g("strategy").items.find((i) => i.to === "/plays");
    expect(item?.label).toBe("Plays");
    expect(item?.leadersOnly).toBeFalsy();
    expect(visibleItems(g("strategy"), false).some((i) => i.to === "/plays")).toBe(true);
    expect(readFileSync("src/components/command-palette.tsx", "utf8")).toMatch(/NAV_GROUPS\.map/);
  });
  it("finds Plays in ⌘K when you type «equipos» or «plays gtm» (SDD play-teams CA-12)", () => {
    const words = g("strategy")
      .items.find((i) => i.to === "/plays")
      ?.keywords?.split(/\s+/);
    expect(words).toContain("equipos");
    expect(words).toContain("gtm");
  });
  it("lists «Conectar asistentes» in Ajustes for everyone, once in the palette (P-060)", () => {
    expect(visibleItems(g("settings"), false).map((i) => i.to)).toContain("/connect");
    const palette = NAV_GROUPS.flatMap((x) => paletteItems(x, false)).map((i) => i.to);
    expect(palette.filter((to) => to === "/connect")).toHaveLength(1);
  });
  it("calls /inbox «Sugerencias» in the bottom bar and its empty state too (X17, D4)", () => {
    const shell = readFileSync("src/routes/_authenticated/route.tsx", "utf8");
    expect(shell).toMatch(/to: "\/inbox", label: "Sugerencias"/);
    expect(readFileSync("src/routes/_authenticated/inbox.tsx", "utf8")).not.toMatch(/Bandeja/);
  });
});

describe("Folding (nokko-nav-groups-v2)", () => {
  it("a fixed group is always open", () => {
    expect(groupOpen(g("day"), "/company", false)).toBe(true);
    expect(groupOpen(g("sell"), "/company", false)).toBe(true);
  });
  it("without a saved choice, Tu estrategia is open and Ajustes closed", () => {
    expect(groupOpen(g("strategy"), "/home", undefined)).toBe(true);
    expect(groupOpen(g("settings"), "/home", undefined)).toBe(false);
  });
  it("a saved choice wins over the default", () => {
    expect(groupOpen(g("strategy"), "/home", false)).toBe(false);
    expect(groupOpen(g("settings"), "/home", true)).toBe(true);
  });
  it("with nothing saved, a folding group opens when you are on one of its pages", () => {
    expect(groupOpen(g("settings"), "/team", undefined)).toBe(true);
    expect(groupOpen(g("strategy"), "/strategy/icp", undefined)).toBe(true);
  });
  // D12 · R2: the click rules; folding a group while on one of its pages keeps it folded (aria-expanded is true).
  it("a group folded by the person stays folded even on one of its pages", () => {
    expect(groupOpen(g("settings"), "/team", false)).toBe(false);
    expect(groupOpen(g("strategy"), "/debates", false)).toBe(false);
  });
  it("arriving at a page of a folded group opens it once; folding it there afterwards is respected", () => {
    expect(openOnArrival({ settings: false }, "/team")).toEqual({ settings: true });
    expect(openOnArrival({ settings: false, strategy: false }, "/home")).toEqual({
      settings: false,
      strategy: false,
    });
    const same = { settings: true };
    expect(openOnArrival(same, "/team")).toBe(same);
    expect(openOnArrival({}, "/team")).toEqual({});
  });
  it("uses a new key, so what was saved for «Estrategia» does not fold «Tu estrategia»", () => {
    expect(NAV_GROUPS_KEY).toBe("nokko-nav-groups-v2");
    localStorage.clear();
    localStorage.setItem("nokko-nav-groups", JSON.stringify({ strategy: false, more: true }));
    expect(readOpenGroups()).toEqual({});
    saveOpenGroups({ strategy: false, settings: true });
    expect(JSON.parse(localStorage.getItem(NAV_GROUPS_KEY) ?? "")).toEqual({
      strategy: false,
      settings: true,
    });
    expect(readOpenGroups()).toEqual({ strategy: false, settings: true });
  });
  it("ignores garbage or values that are not booleans", () => {
    localStorage.setItem(NAV_GROUPS_KEY, "{not json");
    expect(readOpenGroups()).toEqual({});
    localStorage.setItem(NAV_GROUPS_KEY, JSON.stringify({ strategy: "no", settings: true, x: 1 }));
    expect(readOpenGroups()).toEqual({ settings: true });
    localStorage.clear();
  });
});

describe("Iconos de la barra (Varo, 2026-12-14)", () => {
  const WANT: Record<string, string> = {
    "/home": "House",
    "/inbox": "Inbox",
    "/approvals": "Stamp",
    "/accounts": "Building2",
    "/leads": "UserPlus",
    "/deals": "SquareKanban",
    "/people": "Contact",
    "/replies": "MessageSquareReply",
    "/discoveries": "Radar",
    "/strategy": "Compass",
    "/plays": "ChessKnight",
    "/metrics": "ChartLine",
    "/products": "Package",
    "/hub": "BookOpen",
    "/abm": "Handshake",
    "/advisor": "Lightbulb",
    "/cycle": "IterationCw",
    "/debates": "MessagesSquare",
    "/theory-u": "Spline",
    "/company": "BriefcaseBusiness",
    "/team": "Users",
    "/integrations": "Blocks",
    "/connect": "Cable",
    "/memory": "Brain",
    "/onboarding": "Milestone",
    "/setup": "Settings",
  };
  it("every one of the 26 destinations has the icon of the table", () => {
    expect(Object.keys(NAV_ICONS).sort()).toEqual(NAV.map((i) => i.to).sort());
    for (const [to, name] of Object.entries(WANT))
      expect(NAV_ICONS[to]?.displayName, to).toBe(name);
    expect(AGENT_ICON.displayName).toBe("Sparkles");
  });
  it("one icon per destination: no two routes (nor the agent) share an icon", () => {
    const icons = [...Object.values(NAV_ICONS), AGENT_ICON];
    expect(icons).toHaveLength(27);
    expect(new Set(icons).size).toBe(icons.length);
  });
  it("keeps the four bottom-bar icons, so the mobile bar does not change (P8)", () => {
    expect(["/home", "/inbox", "/leads", "/deals"].map((t) => NAV_ICONS[t]?.displayName)).toEqual([
      "House",
      "Inbox",
      "UserPlus",
      "SquareKanban",
    ]);
  });
});
