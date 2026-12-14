// specs/ui-amigable capa 2 (diseno.md §1, P7): four groups, Tu día and Vender fixed, Tu estrategia folding (open) and
// Ajustes folding (closed); no «Más». Advanced hides links, never routes or permissions. paletteOnly links (Puesta en
// marcha, Configuración) stay out of the sidebar (its setup card leads there) but in ⌘K. Shell and palette share it.
import {
  Blocks,
  BookOpen,
  Brain,
  BriefcaseBusiness,
  Building2,
  Cable,
  ChartLine,
  ChessKnight,
  Compass,
  Contact,
  Handshake,
  House,
  Inbox,
  IterationCw,
  Lightbulb,
  MessageSquareReply,
  MessagesSquare,
  Milestone,
  Package,
  Radar,
  Settings,
  Sparkles,
  Spline,
  SquareKanban,
  Stamp,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { storageGet, storageSet } from "@/lib/safe-storage";

export type NavItem = {
  to: string;
  label: string;
  leadersOnly?: boolean;
  advancedOnly?: boolean;
  /** Reachable from ⌘K (and the setup pill) but not listed in the sidebar. */
  paletteOnly?: boolean;
  keywords?: string;
};
export type NavGroupKey = "day" | "sell" | "strategy" | "settings";
export type NavGroup = {
  key: NavGroupKey;
  title: string;
  collapsible: boolean;
  /** Open until the person folds it (only meaningful when collapsible). */
  defaultOpen: boolean;
  /** Colour of the 28 px circle of its items: area-1…4 (DESIGN §4, P7). */
  area: 1 | 2 | 3 | 4;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    key: "day",
    title: "Tu día",
    collapsible: false,
    defaultOpen: true,
    area: 1,
    items: [
      { to: "/home", label: "Inicio", keywords: "hoy resumen" },
      { to: "/inbox", label: "Sugerencias", keywords: "bandeja propuestas pendientes" },
      { to: "/approvals", label: "Aprobaciones" },
    ],
  },
  {
    key: "sell",
    title: "Vender",
    collapsible: false,
    defaultOpen: true,
    area: 2,
    items: [
      { to: "/accounts", label: "Cuentas", keywords: "empresas clientes" },
      { to: "/leads", label: "Leads", keywords: "entrada prospectos" },
      { to: "/deals", label: "Pipeline", keywords: "deals oportunidades" },
      { to: "/people", label: "Personas", keywords: "contactos" },
      { to: "/replies", label: "Respuestas", keywords: "gmail email bandeja" },
      { to: "/discoveries", label: "Descubiertos" },
    ],
  },
  {
    key: "strategy",
    title: "Tu estrategia",
    collapsible: true,
    defaultOpen: true,
    area: 3,
    items: [
      { to: "/strategy", label: "Estrategia GTM", keywords: "icp segmentos posicionamiento" },
      {
        to: "/plays",
        label: "Plays",
        keywords: "plays gtm jugadas señales automatizaciones equipos grupos",
      },
      { to: "/metrics", label: "Métricas", keywords: "cac payback funnel" },
      { to: "/products", label: "Productos" },
      { to: "/hub", label: "Conocimiento" },
      { to: "/abm", label: "ABM y partners" },
      { to: "/advisor", label: "Asesor GTM", leadersOnly: true },
      { to: "/cycle", label: "Ciclo GTM", advancedOnly: true },
      { to: "/debates", label: "Debates", advancedOnly: true },
      { to: "/theory-u", label: "Theory U", advancedOnly: true },
    ],
  },
  {
    key: "settings",
    title: "Ajustes",
    collapsible: true,
    defaultOpen: false,
    area: 4,
    items: [
      { to: "/company", label: "Empresa", keywords: "ajustes" },
      { to: "/team", label: "Equipo", keywords: "ajustes miembros invitaciones" },
      { to: "/integrations", label: "Conexiones", keywords: "ajustes integraciones" },
      {
        to: "/connect",
        label: "Conectar asistentes",
        keywords: "mcp claude chatgpt codex telegram asistentes",
      },
      { to: "/memory", label: "Memoria", keywords: "ajustes" },
      {
        to: "/onboarding",
        label: "Puesta en marcha",
        paletteOnly: true,
        keywords: "empezar lectura fuentes",
      },
      { to: "/setup", label: "Configuración", paletteOnly: true, keywords: "setup ajustes" },
    ],
  },
];

export const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
export const isActive = (path: string, to: string) => path === to || path.startsWith(`${to}/`);

/** NK-0168 + Varo's table (diseno.md «Iconos de la barra»): one icon per destination, always with its label. */
export const NAV_ICONS: Record<string, LucideIcon> = {
  "/home": House,
  "/inbox": Inbox,
  "/approvals": Stamp,
  "/accounts": Building2,
  "/leads": UserPlus,
  "/deals": SquareKanban,
  "/people": Contact,
  "/replies": MessageSquareReply,
  "/discoveries": Radar,
  "/strategy": Compass,
  "/plays": ChessKnight,
  "/metrics": ChartLine,
  "/products": Package,
  "/hub": BookOpen,
  "/abm": Handshake,
  "/advisor": Lightbulb,
  "/cycle": IterationCw,
  "/debates": MessagesSquare,
  "/theory-u": Spline,
  "/company": BriefcaseBusiness,
  "/team": Users,
  "/integrations": Blocks,
  "/connect": Cable,
  "/memory": Brain,
  "/onboarding": Milestone,
  "/setup": Settings,
};
/** The agent is an action, not a route; same icon wherever it is offered as a tab. */
export const AGENT_ICON: LucideIcon = Sparkles;

/** Items this person may see in a group of the sidebar. */
export const visibleItems = (g: NavGroup, isLeader: boolean, advanced = false) =>
  g.items.filter(
    (i) => !i.paletteOnly && (!i.leadersOnly || isLeader) && (!i.advancedOnly || advanced),
  );

/**
 * A fixed group is always open. A folding one follows what the person chose in this browser (the click rules, even on
 * one of its pages: D12 · R2); with nothing saved it opens on its own pages and otherwise takes its default (Tu
 * estrategia open, Ajustes closed).
 */
export const groupOpen = (g: NavGroup, path: string, saved: boolean | undefined) =>
  !g.collapsible || (saved ?? (g.items.some((i) => isActive(path, i.to)) || g.defaultOpen));

/**
 * Arriving at a page of a group the person had folded opens it, so the active entry is never hidden. Returns the same
 * object when nothing changes (no extra save or render).
 */
export function openOnArrival(
  saved: Partial<Record<NavGroupKey, boolean>>,
  path: string,
): Partial<Record<NavGroupKey, boolean>> {
  const g = NAV_GROUPS.find((x) => x.collapsible && x.items.some((i) => isActive(path, i.to)));
  return g && saved[g.key] === false ? { ...saved, [g.key]: true } : saved;
}

/** New key for B: what was saved for «Estrategia»/«Más» must not fold the new groups. */
export const NAV_GROUPS_KEY = "nokko-nav-groups-v2";

/** Folded/unfolded groups saved in this browser; anything unreadable counts as nothing saved. */
export function readOpenGroups(): Partial<Record<NavGroupKey, boolean>> {
  const raw = storageGet("local", NAV_GROUPS_KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Partial<Record<NavGroupKey, boolean>> = {};
    for (const g of NAV_GROUPS) {
      const v = (parsed as Record<string, unknown>)[g.key];
      if (typeof v === "boolean") out[g.key] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveOpenGroups(v: Partial<Record<NavGroupKey, boolean>>) {
  storageSet("local", NAV_GROUPS_KEY, JSON.stringify(v));
}
