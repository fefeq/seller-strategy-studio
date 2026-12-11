// Daily briefing email (server-only, admin client: every query filters by the company and the person).
// The hourly job calls runDailyEmails; each member of a company gets their own email, about their current
// company, at their hour (8:00 local by default), once per local day (job_locks daily_email:<user>:<day>).
// The words come from src/lib/briefing.ts, so Inicio and the email say the same.
import type { Db } from "@/lib/org-data";
import { autoWork, todayItems } from "@/lib/briefing";
import { fetchAll } from "@/lib/fetch-all";
import { loadDecisionQueue } from "@/lib/decision-queue-data";
import { queueCount, type QueueItem } from "@/lib/decision-queue";
import { formatMoney } from "@/lib/money";
import {
  DEFAULT_DAILY,
  dailyEmailBody,
  dailyEmailDue,
  dailySubject,
  localClock,
  type DailyContent,
  type DailyPrefs,
} from "@/lib/daily-email";
import { safeErrorLog } from "@/lib/agent/safe-error-log";

const BASE = () => process.env["APP_URL"] || "https://nokko.ai";
const MAX_PER_RUN = 300;

/**
 * Detectors whose rows the server writes. A member may insert a suggestion with any title (migration 0118 grants it),
 * so by email only these keep theirs; the questions of the AI («setup_question») are saved from the browser.
 */
export const SERVER_DETECTORS: ReadonlySet<string> = new Set([
  // src/lib/proactive/detectors
  "account_missing_key",
  "account_signal",
  "followup_sequence",
  "late_lead",
  "low_coverage",
  "meddpicc_gaps",
  "meeting_no_notes",
  "meeting_no_prep",
  "no_decision_maker",
  "onboarding_stalled",
  "past_close_date",
  "product_qualified",
  "registration_expiring",
  "setup_incomplete",
  "stale_deal",
  "trial_conversion",
  "unassigned_accounts",
  "usage_drop",
  // jobs and server cores
  "account_assigned",
  "account_cooling",
  "account_researched",
  "custom_play",
  "discoveries",
  "field_proposal",
  "lead_enriched",
  "meeting_prepped",
  "plays_diagnosis",
  "weekly_report",
]);

/** specs/cola-unica D24 and D25: free text anyone could have written stays in the app. */
function emailLine(i: QueueItem): string {
  if (i.kind === "approval") return "Aprobación pendiente";
  if (i.kind === "action" || i.kind === "pilot") return "Acción del agente";
  if (i.kind === "change") return i.fromServer ? i.title : "Cambio de estrategia";
  // «strategy» is only written by the server, so a strategy_* name alone proves nothing.
  return i.row.strategy != null || SERVER_DETECTORS.has(i.row.detector)
    ? i.title
    : "Sugerencia pendiente";
}

export async function buildDailyContent(
  db: Db,
  userId: string,
  orgId: string,
  now: Date,
  prefs: DailyPrefs,
): Promise<DailyContent> {
  const clock = localClock(now, prefs.timezone);
  const since = new Date(now.getTime() - (24 * 60 + clock.minutes) * 60_000).toISOString(); // yesterday 00:00 local
  const dayStart = new Date(now.getTime() - clock.minutes * 60_000);
  const dayEnd = new Date(dayStart.getTime() + 24 * 3_600_000);
  const mineOrOpen = `user_id.is.null,user_id.eq.${userId}`;
  const [
    org,
    prof,
    member,
    stages,
    usage,
    leads,
    memories,
    signals,
    news,
    jobs,
    meetings,
    tasks,
    deals,
    followups,
  ] = await Promise.all([
    db.from("organizations").select("name,currency").eq("id", orgId).maybeSingle(),
    db.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    db.from("org_members").select("role").eq("org_id", orgId).eq("user_id", userId),
    db.from("deal_stages").select("key,kind").eq("org_id", orgId),
    fetchAll((a, b) =>
      db
        .from("integration_usage")
        .select("trigger,need,cost,cost_kind,currency,created_at")
        .eq("org_id", orgId)
        .gte("created_at", since)
        .order("id")
        .range(a, b),
    ),
    db.from("leads").select("enriched_at").eq("org_id", orgId).gte("enriched_at", since).limit(500),
    db
      .from("memories")
      .select("learned,created_at")
      .eq("org_id", orgId)
      .or(mineOrOpen)
      .gte("created_at", since)
      .limit(500),
    db
      .from("account_signals")
      .select("found_at")
      .eq("org_id", orgId)
      .gte("found_at", since)
      .limit(500),
    db
      .from("suggestions")
      .select("created_at,detector")
      .eq("org_id", orgId)
      .eq("status", "pending")
      .or(mineOrOpen)
      .gte("created_at", since)
      .limit(500),
    db
      .from("background_jobs")
      .select("status,finished_at")
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .gte("finished_at", since)
      .limit(200),
    db
      .from("meetings")
      .select("id,title,scheduled_at,account_id")
      .eq("org_id", orgId)
      .gte("scheduled_at", dayStart.toISOString())
      .lt("scheduled_at", dayEnd.toISOString())
      .order("scheduled_at")
      .limit(20),
    db
      .from("tasks")
      .select("title,due_date,done,owner_id")
      .eq("org_id", orgId)
      .eq("done", false)
      .lte("due_date", clock.day)
      .limit(200),
    db
      .from("deals")
      .select("name,close_date,owner_id,stage")
      .eq("org_id", orgId)
      .lte("close_date", clock.day)
      .limit(500),
    db
      .from("leads")
      .select("company,next_step_at,owner_id,stage")
      .eq("org_id", orgId)
      .lte("next_step_at", clock.day)
      .limit(500),
  ]);
  const currency = org.data?.currency ?? "EUR";
  // Spend keeps the currency it was charged in; everything else is the company's.
  const money = (n: number, cur = currency) =>
    n < 1
      ? new Intl.NumberFormat("es-ES", {
          style: "currency",
          currency: cur,
          minimumFractionDigits: 2,
        }).format(n)
      : formatMoney(n, cur, true);
  const leader = (member.data ?? []).some((m) => m.role === "owner" || m.role === "sales_leader");
  const closedKeys = new Set(
    (stages.data ?? []).filter((s) => s.kind !== "open").map((s) => s.key),
  );
  // todayItems prints times with the server clock (UTC on the worker): shift meetings to local wall time first.
  const shift = (iso: string | null) =>
    iso ? new Date(new Date(iso).getTime() + clock.offsetMin * 60_000).toISOString() : iso;
  const auto = autoWork(
    {
      since,
      usage: usage.rows,
      leads: leads.data ?? [],
      memories: memories.data ?? [],
      signals: signals.data ?? [],
      suggestions: news.data ?? [],
      jobs: jobs.data ?? [],
    },
    money,
  );
  const today = todayItems({
    today: clock.day,
    userId,
    leader,
    meetings: (meetings.data ?? []).map((m) => ({ ...m, scheduled_at: shift(m.scheduled_at) })),
    tasks: tasks.data ?? [],
    leads: followups.data ?? [],
    deals: (deals.data ?? []).map((d) => ({
      ...d,
      closed: closedKeys.has(d.stage) || d.stage === "won" || d.stage === "lost",
    })),
  });
  // The one number of pending decisions (specs/cola-unica D8): this client has no RLS, the loader filters explicitly.
  const queue = await loadDecisionQueue(db, {
    orgId,
    userId,
    roles: (member.data ?? []).map((m) => m.role),
  });
  const rest = queueCount(queue.items) - 3;
  const decisions = [
    ...queue.items.slice(0, 3).map(emailLine),
    ...(rest > 0 ? [`y ${rest} más en Sugerencias`] : []),
  ];
  return {
    name: prof.data?.full_name?.split(" ")[0] ?? "",
    orgName: org.data?.name ?? "Nokko",
    auto,
    decisions,
    pending: queueCount(queue.items),
    // A failed read of the roles also leaves the count short.
    partial: queue.failed.length > 0 || !!member.error,
    today,
    hour: prefs.daily_email_hour,
  };
}

async function sendOne(
  db: Db,
  userId: string,
  email: string,
  orgId: string,
  now: Date,
  prefs: DailyPrefs,
  key?: string,
) {
  const content = await buildDailyContent(db, userId, orgId, now, prefs);
  const { text, html } = dailyEmailBody(content, BASE());
  const { sendEmail } = await import("@/lib/email.server");
  return sendEmail({
    to: [email],
    subject: dailySubject(content),
    text,
    html,
    idempotencyKey: key,
  });
}

/** Everyone whose hour has come and who has not had today's email yet (bounded per run). */
export async function runDailyEmails(
  db: Db,
  now = new Date(),
): Promise<{ sent: number; failed: number; skipped?: string }> {
  const { emailConfigured } = await import("@/lib/email.server");
  if (!emailConfigured()) return { sent: 0, failed: 0, skipped: "resend not connected" };
  const { data: people } = await db
    .from("profiles")
    .select("id,email,current_org_id")
    .not("email", "is", null)
    .not("current_org_id", "is", null)
    .limit(2000);
  const ids = (people ?? []).map((p) => p.id);
  const { data: prefRows } = ids.length
    ? await db
        .from("notification_prefs")
        .select("user_id,daily_email,daily_email_hour,timezone")
        .in("user_id", ids)
    : { data: [] };
  const prefsOf = new Map((prefRows ?? []).map((p) => [p.user_id, p]));
  let sent = 0,
    failed = 0;
  for (const p of people ?? []) {
    if (sent + failed >= MAX_PER_RUN) break;
    const prefs = { ...DEFAULT_DAILY, ...(prefsOf.get(p.id) ?? {}) } as DailyPrefs;
    const { due, day } = dailyEmailDue(prefs, now);
    if (!due) continue;
    // Still a member of that company? (current_org_id can point to a company they left.)
    const { data: m } = await db
      .from("org_members")
      .select("user_id,organizations!inner(archived_at)")
      .eq("org_id", p.current_org_id!)
      .eq("user_id", p.id)
      .is("organizations.archived_at", null)
      .limit(1);
    if (!m?.length) continue;
    // Claim today's send first; a second run in the same hour finds the row and skips.
    const lock = `daily_email:${p.id}:${day}`;
    const { error: claimed } = await db
      .from("job_locks")
      .insert({ name: lock, last_run_at: now.toISOString() });
    if (claimed) continue;
    try {
      const r = await sendOne(db, p.id, p.email!, p.current_org_id!, now, prefs, lock);
      if (r.sent) {
        sent++;
        continue;
      }
      failed++;
      // Resend refused for a reason that will not fix itself in an hour (unverified domain, bad key): keep the claim.
      if (r.status && r.status !== 429 && r.status < 500) {
        console.error("daily email refused", p.id, r.status);
        continue;
      }
    } catch (e) {
      failed++;
      console.error("daily email failed", p.id, safeErrorLog(e));
    }
    await db.from("job_locks").delete().eq("name", lock); // transient: the next hourly run (inside the window) retries
  }
  return { sent, failed };
}

/** «Envíamelo ahora»: today's email to the person asking, about their current company. */
export async function sendDailyEmailNow(db: Db, userId: string, orgId: string, now = new Date()) {
  const [{ data: prof }, { data: prefs }] = await Promise.all([
    db.from("profiles").select("email").eq("id", userId).maybeSingle(),
    db
      .from("notification_prefs")
      .select("daily_email,daily_email_hour,timezone")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (!prof?.email) throw new Error("Tu usuario no tiene email.");
  const r = await sendOne(db, userId, prof.email, orgId, now, {
    ...DEFAULT_DAILY,
    ...(prefs ?? {}),
  } as DailyPrefs);
  if (!r.sent) {
    if (r.status === 403 && /domain/i.test(r.error ?? ""))
      throw new Error(
        "Resend todavía no tiene verificado el dominio nokko.ai. Añádelo y verifícalo en tu cuenta de Resend y vuelve a probar.",
      );
    throw new Error(r.error ? `No se pudo enviar: ${r.error}` : "No se pudo enviar el email.");
  }
  return { to: prof.email };
}
