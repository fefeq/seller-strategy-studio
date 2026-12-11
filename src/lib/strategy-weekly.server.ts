// specs/bucle-visible D1, D8, D14, D17(2), S4, S5, S11: the Monday of one company. Claims the week in job_locks, runs the
// automatic strategy review (at most once per company and Monday), builds the shared report as before and delivers it to
// Owner and Sales Leader with their own block (what they changed, what happened, what we propose). Runs with the
// privileged client from the hourly job: every query filters by company explicitly.
import type { Db } from "@/lib/org-data";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { parseStrategy } from "@/lib/strategy-suggestions";
import {
  leaderBlock,
  readWeekStatus,
  telegramBlock,
  weekDeltas,
  weekLine,
  type ReviewWeekStatus,
  type WeekBlock,
  type WeekProposal,
} from "@/lib/strategy-weekly";
import { weekStart } from "@/lib/weekly-report";
import {
  buildOrgReport,
  deliver,
  isReportTime,
  weeklyKey,
  WEEKLY_DETECTOR,
} from "@/lib/weekly-report.server";
import type { TrackedAskOpts } from "@/lib/ai-gateway";

export const WEEKLY_LOCK = (orgId: string) => `strategy_weekly:${orgId}`;
/** D17(2): a review the provider failed is retried each hour until then; afterwards the report goes out without it. */
export const REVIEW_DEADLINE_UTC = 12;
/** R1: provider attempts per company and Monday; each one may cost, so the retries are capped. */
export const MAX_REVIEW_ATTEMPTS = 3;
/** S5: without Inngest the hourly request runs at most this many reviews. */
export const MAX_REVIEWS_INLINE = 3;
const LEASE_MS = 10 * 60_000;
const DAY = 86_400_000;

type Ask = (system: string, user: string, opts: TrackedAskOpts) => Promise<string>;
export type WeeklyOrgResult = {
  skipped?: "not_time" | "done" | "locked" | "waiting_review" | "retry" | "error";
  reviewed: boolean;
  created: boolean;
  telegram: number;
  email: number;
};
const none = (skipped: WeeklyOrgResult["skipped"], reviewed = false): WeeklyOrgResult => ({
  skipped,
  reviewed,
  created: false,
  telegram: 0,
  email: 0,
});

const mondayStart = (now: Date) => `${weekStart(now)}T00:00:00.000Z`;
const appUrl = () => process.env["APP_URL"] || "https://nokko.ai";

/** What the review said this week (job_locks), or null when it has not settled yet. */
async function weekStatus(db: Db, orgId: string, now: Date): Promise<ReviewWeekStatus | null> {
  const { data } = await db
    .from("job_locks")
    .select("last_run_at,paused_reason")
    .eq("name", WEEKLY_LOCK(orgId))
    .maybeSingle();
  return data?.last_run_at && data.last_run_at >= mondayStart(now)
    ? readWeekStatus(data.paused_reason)
    : null;
}

/** R1: provider attempts already spent this Monday («attempt:N» in paused_reason until the review settles). */
async function attemptsThisWeek(db: Db, name: string, now: Date): Promise<number> {
  const { data } = await db
    .from("job_locks")
    .select("last_run_at,paused_reason")
    .eq("name", name)
    .maybeSingle();
  if (!data?.last_run_at || data.last_run_at < mondayStart(now)) return 0;
  const m = /^attempt:(\d+)$/.exec(String(data.paused_reason ?? ""));
  return m ? Number(m[1]) : 0;
}

/**
 * R2: the Monday of one company inside the org-maintenance step. It never throws: a failure is logged without its text and
 * the step answers counters with skipped «error», so the steps after it still run; the next hour tries again.
 */
export async function safeWeekly(run: () => Promise<WeeklyOrgResult>): Promise<WeeklyOrgResult> {
  try {
    return await run();
  } catch (e) {
    console.error("monday report failed", safeErrorLog(e));
    return none("error");
  }
}

/**
 * S11: the proposals of this week, read from the database (pending suggestions of a review created since Monday), and
 * the strategy changes applied in the last 7 days. Only for Owner and Sales Leader (callers check it, D14).
 */
export async function loadWeekBlock(
  db: Db,
  orgId: string,
  now: Date,
): Promise<Omit<WeekBlock, "happened" | "appUrl">> {
  const [status, sugs, changes] = await Promise.all([
    weekStatus(db, orgId, now),
    db
      .from("suggestions")
      .select("id,title,priority,created_at,dedupe_key,strategy")
      .eq("org_id", orgId)
      .eq("status", "pending")
      .like("dedupe_key", "strategy\\_%:review:%")
      .gte("created_at", mondayStart(now))
      .order("priority")
      .limit(20),
    db
      .from("strategy_changes")
      .select("target_table,applied_at")
      .eq("org_id", orgId)
      .eq("status", "applied")
      .gte("applied_at", new Date(now.getTime() - 7 * DAY).toISOString())
      .limit(50),
  ]);
  const proposals: WeekProposal[] = (sugs.data ?? []).map((s) => {
    const m = parseStrategy(s.strategy);
    return {
      id: s.id,
      title: s.title,
      ...(m?.change ? { change: m.change, before: m.why?.before ?? {} } : {}),
    };
  });
  return {
    status,
    proposals,
    changes: (changes.data ?? []).map((c) => ({
      table: c.target_table,
      applied_at: c.applied_at,
    })),
  };
}

async function claim(db: Db, name: string, now: Date) {
  await db.from("job_locks").upsert({ name }, { onConflict: "name", ignoreDuplicates: true });
  const { data } = await db
    .from("job_locks")
    .update({ locked_until: new Date(now.getTime() + LEASE_MS).toISOString() })
    .eq("name", name)
    .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
    .select("name");
  return !!data?.length;
}

/**
 * One company's Monday (idempotent: the hourly job may call it every hour, from Inngest or inline). `review: false` (the
 * inline run already did its reviews) waits for a later run, or sends the report without a review from 12 UTC.
 */
export async function weeklyForOrg(
  db: Db,
  orgId: string,
  now = new Date(),
  opts: { review?: boolean; ask?: Ask } = {},
): Promise<WeeklyOrgResult> {
  if (!isReportTime(now)) return none("not_time");
  const key = weeklyKey(orgId, weekStart(now));
  const { data: existing } = await db
    .from("suggestions")
    .select("id,notified_at,title,body")
    .eq("org_id", orgId)
    .eq("dedupe_key", key)
    .maybeSingle();
  if (existing?.notified_at) return none("done");
  const lock = WEEKLY_LOCK(orgId);
  if (!(await claim(db, lock, now))) return none("locked");
  let reviewed = false;
  try {
    let status = await weekStatus(db, orgId, now);
    if (!status) {
      const late = now.getUTCHours() >= REVIEW_DEADLINE_UTC;
      const tries = await attemptsThisWeek(db, lock, now);
      if (opts.review !== false && tries < MAX_REVIEW_ATTEMPTS) {
        reviewed = true;
        const ask = opts.ask ?? (await import("@/lib/ai-gateway")).ask;
        const { executeAutomaticReview } = await import("@/lib/strategy-review-db");
        const r = await executeAutomaticReview(db, orgId, now, ask).catch((e) => {
          console.error("monday strategy review failed", orgId, safeErrorLog(e));
          return { status: "error" as const, created: 0 };
        });
        if (r.status === "error") {
          // R1, D17(2): only a provider failure is retried, each hour until 12 UTC and at most 3 times.
          const n = tries + 1;
          if (!late && n < MAX_REVIEW_ATTEMPTS) {
            await db
              .from("job_locks")
              .update({ last_run_at: now.toISOString(), paused_reason: `attempt:${n}` })
              .eq("name", lock);
            return none("retry", true);
          }
          status = "not_run";
        } else if (r.status === "paused_unread") {
          // R6: the spend could not be read: nothing was asked, so it waits for the next hour until 12 UTC.
          if (!late) return none("retry", true);
          status = "not_run_unread";
        } else if (r.status === "invalid") status = "not_run";
        else status = r.status;
      } else if (late || tries >= MAX_REVIEW_ATTEMPTS) status = "not_run";
      else return none("waiting_review");
      await db
        .from("job_locks")
        .update({ last_run_at: now.toISOString(), paused_reason: status })
        .eq("name", lock);
    }

    // The shared body: same scope as before (D14), whatever the review said.
    const built = await buildOrgReport(db, orgId, now);
    let id = existing?.id ?? null;
    let title = existing?.title ?? `Informe del lunes: ${built.report.headline}`;
    let text = existing?.body ?? built.text;
    if (!existing) {
      const { data: row, error } = await db
        .from("suggestions")
        .insert({
          org_id: orgId,
          detector: WEEKLY_DETECTOR,
          dedupe_key: key,
          priority: 2,
          title,
          body: text,
          link: "/deals",
          action: null,
          user_id: null,
          status: "pending",
        })
        .select("id")
        .single();
      if (error || !row) throw error ?? new Error("weekly report not saved");
      id = row.id;
    } else {
      title = existing.title ?? title;
      text = existing.body ?? text;
    }
    const block: WeekBlock = {
      ...(await loadWeekBlock(db, orgId, now)),
      happened: built.happened,
      appUrl: appUrl(),
    };
    const { data: org } = await db
      .from("organizations")
      .select("name")
      .eq("id", orgId)
      .maybeSingle();
    const out = await deliver(db, orgId, org?.name ?? "", title, text, id!, {
      mail: leaderBlock(block),
      telegram: telegramBlock(block),
    });
    await db.from("suggestions").update({ notified_at: now.toISOString() }).eq("id", id!);
    return { reviewed, created: !existing, telegram: out.telegram, email: out.email };
  } finally {
    await db.from("job_locks").update({ locked_until: null }).eq("name", lock);
  }
}

/**
 * D10: what the line of Inicio says this week. The caller checked the role (canUseAdvisor) before; the client is the
 * privileged one because job_locks has no member policy, so every query filters by the company of the session.
 */
export async function loadWeekLine(db: Db, orgId: string, now = new Date()) {
  const twoAgo = new Date(now.getTime() - 14 * DAY).toISOString();
  const [block, deals, older, leads, segs] = await Promise.all([
    loadWeekBlock(db, orgId, now),
    db
      .from("deals")
      .select("segment_id,created_at")
      .eq("org_id", orgId)
      .gte("created_at", twoAgo)
      .limit(2000),
    // Only whether the company had records before both windows (those inside them are already read above).
    db
      .from("deals")
      .select("segment_id,created_at")
      .eq("org_id", orgId)
      .lt("created_at", twoAgo)
      .limit(1),
    db.from("leads").select("created_at").eq("org_id", orgId).gte("created_at", twoAgo).limit(2000),
    db.from("segments").select("id,name").eq("org_id", orgId),
  ]);
  const happened = block.proposals.length
    ? weekDeltas({
        deals: [...(deals.data ?? []), ...(older.data ?? [])],
        leads: leads.data ?? [],
        segments: segs.data ?? [],
        now,
      })
    : [];
  return weekLine({ status: block.status, happened, proposals: block.proposals });
}
