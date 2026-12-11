import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { canSeePrices } from "@/lib/strategy-suggestions";
import {
  applyPriceVisibility,
  applyProposalVisibility,
  isMemberOf,
  loadMemberRoles,
  rolesOf,
} from "@/lib/telegram-roles";
import { digestMessage, urgentMessage, visibleTo } from "@/lib/telegram-suggestions";

const BATCH = 100;

export const Route = createFileRoute("/api/public/jobs/proactive")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const body = (await request.json().catch(() => ({}))) as { kind?: string };
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");

        // Single-flight lease.
        const lockName = `proactive:${body.kind ?? "hourly"}`;
        const now = new Date();
        await db
          .from("job_locks")
          .upsert({ name: lockName }, { onConflict: "name", ignoreDuplicates: true });
        const { data: got } = await db
          .from("job_locks")
          .update({ locked_until: new Date(now.getTime() + 5 * 60_000).toISOString() })
          .eq("name", lockName)
          .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
          .select("name");
        if (!got?.length) return Response.json({ skipped: "locked" });

        try {
          if (body.kind === "digest") return Response.json(await sendDigests(db));
          // Telegram notices held by someone's night silence go out once it ends.
          {
            const { flushHeldNotices } = await import("@/lib/notices.server");
            await flushHeldNotices(db, now);
          }
          // NK-0174 SDD 2: read-only reply detection on linked mailboxes, bounded per pass; never blocks the rest.
          {
            const { syncReplies } = await import("@/lib/reply-inbox/sync.server");
            await syncReplies(db, now).catch(() => console.error("reply sync failed"));
            // NK-0174 SDD 3 U-2: classify up to 10 fresh human replies (reserve before spend, never replayed).
            const { classifyReplies } = await import("@/lib/reply-inbox/classify-pass.server");
            await classifyReplies(db, now).catch(() => console.error("reply classify failed"));
          }
          const { data: orgs } = await db
            .from("organizations")
            .select("id")
            .is("archived_at", null)
            .order("created_at")
            .limit(BATCH);
          // Inngest answers a ping each hour; while its heartbeat is fresh, each company runs as its own
          // background job with retries (one failing company never blocks the rest). Otherwise, inline as before.
          const { EV, hourKey } = await import("@/lib/inngest/events");
          const { inngestReady, sendEvents, trySend } = await import("@/lib/inngest/send.server");
          await trySend([{ name: EV.ping, data: { at: now.toISOString() } }]);
          if (await inngestReady(db, now)) {
            const queued = await sendEvents(
              (orgs ?? []).map((o) => ({
                name: EV.orgMaintenance,
                data: { org_id: o.id, hour: hourKey(now) },
              })),
            )
              .then(() => true)
              .catch((e) => {
                console.error("inngest dispatch failed", safeErrorLog(e));
                return false;
              });
            if (queued) {
              await notifyUrgent(db);
              // The Monday report and strategy review run per company in org-maintenance («weekly» step, specs/bucle-visible S5).
              const daily = await runDaily(db, now);
              return Response.json({ orgs: orgs?.length ?? 0, mode: "background", daily });
            }
          }
          const { loadSnapshot, syncSuggestions } = await import("@/lib/org-data");
          const { detect } = await import("@/lib/proactive");
          let total = 0;
          for (const o of orgs ?? []) {
            try {
              const snap = await loadSnapshot(db, o.id);
              const found = detect(snap);
              await syncSuggestions(db, o.id, found, [], {
                onboardingSeen: (snap.onboarding ?? []).map((r) => r.user_id),
              });
              total += found.length;
            } catch (e) {
              console.error("proactive org failed", o.id, safeErrorLog(e));
            }
          }
          // New leads through their flow (account, company data, key people, AI proposal): a few per company and run.
          const { leadsToEnrich, enrichLead } = await import("@/lib/inngest/tasks.server");
          let leadFlows = 0;
          for (const o of orgs ?? []) {
            for (const id of await leadsToEnrich(db, o.id, now, 3).catch(() => [] as string[])) {
              try {
                await enrichLead(db, o.id, id, now);
                leadFlows++;
              } catch (e) {
                console.error("lead flow failed", id, safeErrorLog(e));
              }
            }
          }
          // Autopilot: research new accounts, prepare tomorrow's meetings, review cooling accounts (bounded per company).
          const { runActiveCustomPlays } = await import("@/lib/plays/custom/adapters.server");
          for (const o of orgs ?? []) {
            try {
              await runActiveCustomPlays(db, o.id, now);
            } catch {
              console.error("custom play maintenance failed");
            }
          }
          const { autopilotForOrg } = await import("@/lib/autopilot.server");
          for (const o of orgs ?? []) {
            try {
              const r = await autopilotForOrg(db, o.id, now);
              const { notifyAutopilot } = await import("@/lib/notices.server");
              await notifyAutopilot(db, o.id, r, now);
            } catch (e) {
              console.error("autopilot failed", o.id, safeErrorLog(e));
            }
          }
          // «Descubiertos»: each company's weekly search (self-guarded, at most one company per run inline).
          const { discoverForOrg } = await import("@/lib/discoveries.server");
          for (const o of orgs ?? []) {
            try {
              const r = await discoverForOrg(db, o.id, now);
              if (!r.skipped) break;
            } catch (e) {
              console.error("discoveries failed", o.id, safeErrorLog(e));
            }
          }
          await notifyUrgent(db);
          // Monday morning: this week's pipeline report for every company (idempotent, once per week).
          const { runWeeklyReports } = await import("@/lib/weekly-report.server");
          const weekly = await runWeeklyReports(db, now).catch((e) => {
            console.error("weekly reports failed", safeErrorLog(e));
            return null;
          });
          // Stripe: every connected company, at most every few hours.
          const { runStripeSyncs } = await import("@/lib/stripe/sync.server");
          const stripe = await runStripeSyncs(db, now).catch((e) => {
            console.error("stripe syncs failed", safeErrorLog(e));
            return null;
          });
          // News signals (Firecrawl) for a few ABM target accounts per run, each at most weekly.
          const { runSignalRefresh } = await import("@/lib/web-research-core");
          const signals = await runSignalRefresh(db, now).catch((e) => {
            console.error("signal refresh failed", safeErrorLog(e));
            return null;
          });
          // Each company's PostHog (product usage and sign-ups), at most every few hours.
          const { runPosthogSyncs } = await import("@/lib/posthog-sync.server");
          const posthog = await runPosthogSyncs(db, now).catch((e) => {
            console.error("posthog syncs failed", safeErrorLog(e));
            return null;
          });
          const daily = await runDaily(db, now);
          return Response.json({
            orgs: orgs?.length ?? 0,
            mode: "inline",
            detected: total,
            leadFlows,
            weekly,
            stripe,
            signals,
            posthog,
            daily,
          });
        } finally {
          await db
            .from("job_locks")
            .update({ locked_until: null, last_run_at: new Date().toISOString() })
            .eq("name", lockName);
        }
      },
    },
  },
});

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

/** Each person's daily briefing email at their hour (8:00 local by default), once per day. */
async function runDaily(db: Admin, now: Date) {
  const { runDailyEmails } = await import("@/lib/daily-email.server");
  return runDailyEmails(db, now).catch((e) => {
    console.error("daily emails failed", safeErrorLog(e));
    return null;
  });
}

/** Pushes new priority-1 suggestions to linked Telegram users (once per suggestion). */
async function notifyUrgent(db: Admin) {
  const { telegramConfigured, sendText } = await import("@/lib/telegram.server");
  if (!telegramConfigured()) return;
  const { data: links } = await db
    .from("channel_links")
    .select("user_id,chat_id")
    .eq("channel", "telegram")
    .not("chat_id", "is", null);
  const roles = await loadMemberRoles(
    db,
    (links ?? []).map((l) => l.user_id),
  );
  for (const l of links ?? []) {
    const { data: prof } = await db
      .from("profiles")
      .select("current_org_id")
      .eq("id", l.user_id)
      .maybeSingle();
    if (!prof?.current_org_id) continue;
    // O-002: never to a former member who still has the company as current.
    if (!(await isMemberOf(db, prof.current_org_id, l.user_id))) continue;
    const canSee = canSeePrices(rolesOf(roles, prof.current_org_id, l.user_id));
    const who = rolesOf(roles, prof.current_org_id, l.user_id);
    const { data: urgent } = await applyPriceVisibility(
      applyProposalVisibility(
        db
          .from("suggestions")
          .select("id,title,body,action,strategy,detector,dedupe_key")
          .eq("org_id", prof.current_org_id)
          .eq("status", "pending")
          .eq("priority", 1)
          .is("notified_at", null)
          .or(`user_id.is.null,user_id.eq.${l.user_id}`),
        who,
      ),
      canSee,
    ).limit(3);
    // «Te han asignado N cuentas» goes to its person too, though it is not urgent.
    const { data: assigned } = await db
      .from("suggestions")
      .select("id,title,body,action,strategy,detector,dedupe_key")
      .eq("org_id", prof.current_org_id)
      .eq("status", "pending")
      .eq("detector", "account_assigned")
      .eq("user_id", l.user_id)
      .is("notified_at", null)
      .limit(3);
    // specs/bucle-visible S3: a strategy proposal with a change only reaches who may decide it.
    for (const s of visibleTo([...(urgent ?? []), ...(assigned ?? [])], who)) {
      try {
        const m = urgentMessage(s, rolesOf(roles, prof.current_org_id, l.user_id));
        await sendText(l.chat_id!, m.text, m.buttons);
        await db
          .from("suggestions")
          .update({ notified_at: new Date().toISOString() })
          .eq("id", s.id);
      } catch (e) {
        console.error("notify failed", safeErrorLog(e));
      }
    }
  }
}

/** Daily digest: top 3 pending suggestions per linked user. */
async function sendDigests(db: Admin) {
  const { telegramConfigured, sendText } = await import("@/lib/telegram.server");
  const { digest } = await import("@/lib/proactive");
  if (!telegramConfigured()) return { sent: 0, reason: "telegram not connected" };
  const { data: links } = await db
    .from("channel_links")
    .select("user_id,chat_id")
    .eq("channel", "telegram")
    .eq("daily_digest", true)
    .not("chat_id", "is", null);
  const roles = await loadMemberRoles(
    db,
    (links ?? []).map((l) => l.user_id),
  );
  let sent = 0;
  for (const l of links ?? []) {
    const { data: prof } = await db
      .from("profiles")
      .select("current_org_id,full_name")
      .eq("id", l.user_id)
      .maybeSingle();
    if (!prof?.current_org_id) continue;
    // O-002: never to a former member who still has the company as current.
    if (!(await isMemberOf(db, prof.current_org_id, l.user_id))) continue;
    const canSee = canSeePrices(rolesOf(roles, prof.current_org_id, l.user_id));
    const { data: items } = await applyPriceVisibility(
      applyProposalVisibility(
        db
          .from("suggestions")
          .select("id,title,priority,created_at,strategy,detector,dedupe_key")
          .eq("org_id", prof.current_org_id)
          .eq("status", "pending")
          .or(`user_id.is.null,user_id.eq.${l.user_id}`),
        rolesOf(roles, prof.current_org_id, l.user_id),
      ),
      canSee,
    ).limit(50);
    const top = digest(visibleTo(items ?? [], rolesOf(roles, prof.current_org_id, l.user_id)), 3);
    const name = prof.full_name?.split(" ")[0] ?? "";
    const m = digestMessage(top, name, rolesOf(roles, prof.current_org_id, l.user_id));
    try {
      await sendText(l.chat_id!, m.text, m.buttons);
      sent++;
    } catch (e) {
      console.error("digest failed", safeErrorLog(e));
    }
  }
  return { sent };
}
