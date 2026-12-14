// specs/ui-amigable capa 3 (CA3, D6, D13, S3; plan técnico «Conteos de las tarjetas de Inicio»): the cards under
// «¿Qué movemos hoy?». Pure and tested (home-cards.test.ts). Up to 4, only with a count above zero, in each role's order
// of urgency, never an invented number: a source that is unknown (not read yet, failed or cut at the read cap) gives no
// card. The queue cards are sub-counts of the one queue (ADR-002) and disappear while any queue source failed. A card
// only navigates: it never launches a job, spends credits or asks the AI.
import type { IllustrationName } from "@/components/illustrations/catalog";
import { incompleteAccount } from "@/lib/account-filters";
import { queueCount, type QueueItem } from "@/lib/decision-queue";
import { isOpenLeadStage } from "@/lib/lead-funnel";
import { readQualification } from "@/lib/lead-qualification";
import { onboardingProgress } from "@/lib/onboarding";
import type { SegLike } from "@/lib/segment-coverage";
import { staleDeals } from "@/lib/stale";
import { homeScope, taskPriority } from "@/lib/today-inbox";

export const HOME_CARD_MAX = 4;
/** PostgREST answers at most this many rows to a bare select: a list that long may be cut, so it is not counted. */
export const READ_CAP = 1000;

export type HomeRole = "leader" | "ae" | "sdr";

/** Owner and Sales Leader see the company; an SDR their leads; everyone else (AE, SE, CS…) works as an AE. */
export function homeRole(roles: readonly string[]): HomeRole {
  if (roles.some((r) => r === "owner" || r === "sales_leader")) return "leader";
  return roles.includes("sdr") ? "sdr" : "ae";
}

type HomeDeal = {
  id: string;
  stage: string;
  amount: number | null;
  probability: number | null;
  health: string | null;
  owner_id: string | null;
  segment_id: string | null;
  close_date: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};
type HomeAccount = {
  id: string;
  industry: string | null;
  size: string | null;
  country: string | null;
  owner_id: string | null;
};
type HomeMeeting = {
  id: string;
  title: string;
  scheduled_at: string | null;
  account_id: string | null;
  deal_id: string | null;
  created_by: string | null;
};
type HomeTask = { id: string; title: string; due_date: string | null; account_id: string | null };
type HomeLead = { owner_id: string | null; stage: string; qualification: unknown };

/** Every source is `undefined` while it is unknown (loading or failed). */
export type HomeCardsInput = {
  role: HomeRole;
  userId: string | undefined;
  hasOrg: boolean;
  queue:
    | { items: Pick<QueueItem, "key" | "kind" | "priority">[]; failed: readonly unknown[] }
    | undefined;
  home: { deals: HomeDeal[]; accounts: HomeAccount[]; meetings: HomeMeeting[] } | undefined;
  stale: { segments: SegLike[]; staleDays: number | null } | undefined;
  /** session null = this person never started the onboarding. */
  onboarding:
    | { session: { step: string | null; completed_at: string | null } | null; setupPct: number }
    | undefined;
  /** New replies of the last 7 days; null = no mailbox linked (then there is no card at all). */
  replies: number | null | undefined;
  leads: HomeLead[] | undefined;
  tasks: HomeTask[] | undefined;
  now: Date;
};

export type HomeTarget =
  | { to: "/inbox"; item?: string }
  | { to: "/approvals" }
  | { to: "/deals"; deal?: string }
  | { to: "/accounts"; filtro: "sin-completar" }
  | { to: "/accounts/$id"; id: string }
  | { to: "/onboarding" }
  | { to: "/replies" }
  | { to: "/leads" }
  /** The «Hoy» list of «Mientras tanto», where the task is. */
  | { to: "#hoy" }
  | { to: "create-org" };

export type HomeCardId =
  | "urgent"
  | "approvals"
  | "suggestions"
  | "risk"
  | "stale"
  | "accounts"
  | "strategy"
  | "start"
  | "company"
  | "next"
  | "replies"
  | "leads"
  | "tasks";

export type HomeCard = {
  id: HomeCardId;
  /** The real count behind the card; null only for the cards that are a single next step. */
  count: number | null;
  /** Verb first (DESIGN §10). */
  title: string;
  /** One line with the real figure. */
  line: string;
  illustration: IllustrationName;
  target: HomeTarget;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const time = (iso: string) =>
  new Date(iso).toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit" });

/** The queue only counts when every source was read: a partial count would be a number nobody can trust. */
function queueItems(i: HomeCardsInput) {
  return i.queue && i.queue.failed.length === 0 ? i.queue.items : undefined;
}

function urgent(i: HomeCardsInput): HomeCard | null {
  const items = queueItems(i)?.filter((q) => q.priority === 1);
  const n = items ? queueCount(items) : 0;
  if (!items || !n) return null;
  return {
    id: "urgent",
    count: n,
    title: "Decide lo urgente",
    line: `${plural(n, "decisión urgente", "decisiones urgentes")} ${n === 1 ? "te espera" : "te esperan"}`,
    illustration: "al-dia",
    target: { to: "/inbox", item: items[0]!.key },
  };
}

function approvals(i: HomeCardsInput): HomeCard | null {
  const items = queueItems(i)?.filter((q) => q.kind === "approval");
  const n = items ? queueCount(items) : 0;
  if (!n) return null;
  return {
    id: "approvals",
    count: n,
    title: "Revisa las aprobaciones",
    line: plural(n, "aprobación pendiente", "aprobaciones pendientes"),
    illustration: "dia",
    target: { to: "/approvals" },
  };
}

function suggestions(i: HomeCardsInput): HomeCard | null {
  const items = queueItems(i)?.filter((q) => q.kind !== "approval");
  const n = items ? queueCount(items) : 0;
  if (!items || !n) return null;
  return {
    id: "suggestions",
    count: n,
    title: "Revisa tus sugerencias",
    line: `${plural(n, "sugerencia espera", "sugerencias esperan")} tu decisión`,
    illustration: "al-dia",
    target: { to: "/inbox", item: items[0]!.key },
  };
}

function risk(i: HomeCardsInput): HomeCard | null {
  if (!i.home) return null;
  const open = i.home.deals.filter((d) => d.stage !== "won" && d.stage !== "lost");
  const scoped = i.role === "leader" ? open : open.filter((d) => d.owner_id === i.userId);
  const red = scoped.filter((d) => d.health === "red");
  // The same count as the headline (homeScope), so Inicio says one number.
  const n = homeScope(i.home.deals, { leader: i.role === "leader", userId: i.userId }).riskDeals;
  if (!n) return null;
  return {
    id: "risk",
    count: n,
    title: "Rescata deals en riesgo",
    line: plural(n, "deal en riesgo", "deals en riesgo"),
    illustration: "pipeline",
    target: red.length === 1 ? { to: "/deals", deal: red[0]!.id } : { to: "/deals" },
  };
}

function stale(i: HomeCardsInput): HomeCard | null {
  if (!i.home || !i.stale || !i.userId) return null;
  const mine = i.home.deals.filter((d) => d.owner_id === i.userId);
  const cold = staleDeals(mine, i.stale.segments, i.stale.staleDays, i.now).filter((r) => r.stale);
  const n = cold.length;
  if (!n) return null;
  return {
    id: "stale",
    count: n,
    title: "Retoma tus deals",
    line: plural(n, "deal sin actividad", "deals sin actividad"),
    illustration: "pipeline",
    target: n === 1 ? { to: "/deals", deal: cold[0]!.deal.id } : { to: "/deals" },
  };
}

function accounts(i: HomeCardsInput): HomeCard | null {
  if (!i.home || i.home.accounts.length >= READ_CAP) return null;
  const n = i.home.accounts.filter(incompleteAccount).length;
  if (!n) return null;
  return {
    id: "accounts",
    count: n,
    title: `Completa ${plural(n, "cuenta", "cuentas")}`,
    line: "Les falta sector, tamaño o país",
    illustration: "cuentas",
    // D6: it opens the filter; completing (which spends) keeps asking for its own confirmation there.
    target: { to: "/accounts", filtro: "sin-completar" },
  };
}

const START: HomeCard = {
  id: "start",
  count: null,
  title: "Empieza tu puesta en marcha",
  line: "Nokko conoce tu empresa en 7 pasos",
  illustration: "guia",
  target: { to: "/onboarding" },
};

function strategy(i: HomeCardsInput): HomeCard | null {
  if (!i.onboarding) return null;
  if (i.onboarding.session === null) return START;
  // D8 + D13: the same «te faltan N» as the sidebar card, over the 7 steps, counting only closed steps.
  const p = onboardingProgress(i.onboarding.session, i.onboarding.setupPct);
  if (!p) return null;
  return {
    id: "strategy",
    count: p.left,
    title: "Termina tu estrategia",
    line: `Te faltan ${p.left} de ${p.of} pasos`,
    illustration: "guia",
    target: { to: "/onboarding" },
  };
}

function next(i: HomeCardsInput): HomeCard | null {
  if (!i.home || !i.userId) return null;
  const myDeals = new Set(i.home.deals.filter((d) => d.owner_id === i.userId).map((d) => d.id));
  const meeting = i.home.meetings
    .filter((m) => m.created_by === i.userId || (!!m.deal_id && myDeals.has(m.deal_id)))
    .filter((m) => !!m.scheduled_at && new Date(m.scheduled_at) >= i.now)
    .sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!))[0];
  if (meeting)
    return {
      id: "next",
      count: 1,
      title: "Prepara tu próxima reunión",
      line: `${meeting.title} · ${time(meeting.scheduled_at!)}`,
      illustration: "dia",
      target: meeting.deal_id
        ? { to: "/deals", deal: meeting.deal_id }
        : meeting.account_id
          ? { to: "/accounts/$id", id: meeting.account_id }
          : { to: "#hoy" },
    };
  const task = (i.tasks ?? [])
    .filter((t) => !!t.due_date)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))[0];
  if (!task) return null;
  return {
    id: "next",
    count: 1,
    title: "Cierra tu próxima tarea",
    line: task.title,
    illustration: "dia",
    target: task.account_id ? { to: "/accounts/$id", id: task.account_id } : { to: "#hoy" },
  };
}

function replies(i: HomeCardsInput): HomeCard | null {
  const n = i.replies;
  if (!n) return null;
  return {
    id: "replies",
    count: n,
    title: "Lee las respuestas nuevas",
    line: `${plural(n, "respuesta", "respuestas")} en los últimos 7 días`,
    illustration: "leads",
    target: { to: "/replies" },
  };
}

function leads(i: HomeCardsInput): HomeCard | null {
  if (!i.leads || !i.userId) return null;
  const n = i.leads.filter(
    (l) =>
      isOpenLeadStage(l.stage) &&
      (l.owner_id === i.userId || l.owner_id === null) &&
      readQualification(l.qualification) === null,
  ).length;
  if (!n) return null;
  return {
    id: "leads",
    count: n,
    title: "Califica tus leads",
    line: plural(n, "lead sin calificar", "leads sin calificar"),
    illustration: "leads",
    target: { to: "/leads" },
  };
}

function tasks(i: HomeCardsInput): HomeCard | null {
  if (!i.tasks) return null;
  const today = i.now.toISOString().slice(0, 10);
  const n = i.tasks.filter((t) => taskPriority(t.due_date, today) === 1).length;
  if (!n) return null;
  return {
    id: "tasks",
    count: n,
    title: "Cierra las tareas de hoy",
    line: `${plural(n, "tarea vence", "tareas vencen")} hoy`,
    illustration: "dia",
    target: { to: "#hoy" },
  };
}

/** Each role's cards, most urgent first (specs/ui-amigable/diseno.md §2). */
const ORDER: Record<HomeRole, ((i: HomeCardsInput) => HomeCard | null)[]> = {
  leader: [urgent, risk, accounts, strategy, approvals],
  ae: [next, stale, replies, suggestions],
  sdr: [leads, replies, tasks, suggestions],
};

export function homeCards(i: HomeCardsInput): HomeCard[] {
  if (!i.hasOrg)
    return [
      {
        id: "company",
        count: null,
        title: "Crea tu empresa",
        line: "Nombre, web y moneda: Nokko lo organiza todo por empresa",
        illustration: "guia",
        target: { to: "create-org" },
      },
    ];
  // E4: a leader of a company with nothing yet has one thing to do.
  if (
    i.role === "leader" &&
    i.onboarding?.session === null &&
    i.home &&
    i.home.deals.length === 0 &&
    i.home.accounts.length === 0
  )
    return [START];
  return ORDER[i.role]
    .map((card) => card(i))
    .filter((c): c is HomeCard => !!c && (c.count === null || c.count > 0))
    .slice(0, HOME_CARD_MAX);
}

/**
 * «Estás al día» (E3) only when every source of this role was read and nothing failed: an unread or failed source
 * never lets Inicio claim there is nothing to do (ADR-002).
 */
export function homeUpToDate(i: HomeCardsInput): boolean {
  if (!i.hasOrg || !i.queue || i.queue.failed.length > 0 || !i.home) return false;
  if (homeCards(i).length > 0) return false;
  if (i.role === "leader") return !!i.onboarding && i.home.accounts.length < READ_CAP;
  if (i.role === "ae") return !!i.stale && !!i.tasks && i.replies !== undefined;
  return !!i.leads && !!i.tasks && i.replies !== undefined;
}
