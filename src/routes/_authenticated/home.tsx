import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCurrency, useMe } from "@/hooks/use-me";
import { useSetup } from "@/hooks/use-setup";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { useStaleSettings } from "@/components/stale-settings";
import { AskNokko } from "@/components/home/ask-nokko";
import { HomeCards, HomeCardsSkeleton } from "@/components/home/home-cards";
import { TodayInbox } from "@/components/home/today-inbox";
import {
  useHomeReplies,
  useLeadsToQualify,
  useNextMeeting,
  useTodayTasks,
} from "@/hooks/use-home-today";
import { Empty } from "@/components/page";
import { queueCount } from "@/lib/decision-queue";
import { usePausedSources } from "@/hooks/use-paused-sources";
import { homeCards, homeRole, homeUpToDate } from "@/lib/home-cards";
import { canManageSources } from "@/lib/intake-pause";
import { homeHeadline } from "@/lib/headlines";
import { homeScope, localDay } from "@/lib/today-inbox";
import { aiResumeLine } from "@/lib/budget-copy";
import { orchestratorStatus } from "@/lib/orchestrator.functions";
import { homeQuery, settle } from "@/hooks/screen-queries";
import { storageGet, storageSet } from "@/lib/safe-storage";
import { DEMO_EXCLUDED_DOMAINS, isDemoMode } from "@/lib/demo-mode";
import { TIME_BUDGETS, budgetKey, parseBudget, type TimeBudget } from "@/lib/daily-queue";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Inicio — Nokko" },
      { name: "description", content: "Tu vista según tu rol." },
      { property: "og:title", content: "Inicio — Nokko" },
      { property: "og:description", content: "Tu vista según tu rol." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => settle(context.queryClient.ensureQueryData(homeQuery)),
  component: HomePage,
});

/**
 * The AI cap paused the AI (same status as Conexiones). Unknown or unreadable = not paused by the cap: Inicio never
 * says «se alcanzó el tope» by guess (specs/ui-amigable D15, V8). `resumes` only when the monthly cap exists.
 */
function useAiPause(enabled: boolean): { paused: boolean; resumes: string | null } {
  const read = useServerFn(orchestratorStatus);
  const { data } = useQuery({
    queryKey: ["orchestrator-status"],
    enabled,
    queryFn: () => read(),
    staleTime: 60_000,
    retry: false,
  });
  const ai = data?.ai;
  return {
    paused: ai?.paused === true && !ai.readFailed,
    resumes: aiResumeLine(ai, new Date()),
  };
}

/**
 * specs/ui-amigable capa 3 (CA3; DESIGN P1, P3, P13, P15): greeting → «¿Qué movemos hoy?» → the field of Nokko → up to
 * 4 cards (pure rule in src/lib/home-cards.ts) → «Mientras tanto» with the conclusion line and «Hoy». One primary
 * action: the field. The cards never use AI, so they keep working with the AI paused.
 */
function HomePage() {
  const { data: me } = useMe();
  const { money: fmt } = useCurrency();
  const { data: setup, isError: setupError } = useSetup();
  const { data: onboarding, isError: onboardingError } = useOnboarding();
  const queueQ = useDecisionQueue();
  const homeQ = useQuery(homeQuery);
  const data = homeQ.data;
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const roles = me?.roles ?? [];
  const role = homeRole(roles);
  const leader = role === "leader";
  const staleQ = useStaleSettings();
  const tasksQ = useTodayTasks();
  const repliesQ = useHomeReplies();
  const meetingQ = useNextMeeting(role === "ae");
  const leadsQ = useLeadsToQualify(role === "sdr");
  // S4: not by HomeRole (Marketing works as an AE): whoever manages connections.
  const canManage = canManageSources(roles);
  const pausedQ = usePausedSources(canManage);
  const ai = useAiPause(!!orgId);
  const [budget, setBudget] = useState<TimeBudget>(parseBudget(null));
  const [excluded, setExcluded] = useState<number | null>(null);
  // Browser storage is read after hydration so server and client render the same first frame.
  useEffect(() => {
    if (orgId) setBudget(parseBudget(storageGet("local", budgetKey(orgId))));
  }, [orgId]);
  useEffect(() => {
    setExcluded(isDemoMode() ? DEMO_EXCLUDED_DOMAINS.length : null);
  }, []);
  function pickBudget(b: TimeBudget) {
    setBudget(b);
    if (orgId) storageSet("local", budgetKey(orgId), b);
  }

  // Each source is passed only once it is known: loading or failed = undefined = no card and never «al día».
  const input = {
    role,
    userId,
    hasOrg: !!me?.currentOrg,
    queue: queueQ.isError ? undefined : queueQ.data,
    home: homeQ.isError ? undefined : data,
    // R6: without the segments the threshold would be a default, not the real cycle: no stale number at all.
    stale: staleQ.isError || staleQ.data?.segmentsFailed ? undefined : staleQ.data,
    onboarding:
      leader && setup && !setupError && !onboardingError && onboarding !== undefined
        ? { session: onboarding, setupPct: setup.status.pct }
        : undefined,
    replies: repliesQ.isError ? undefined : repliesQ.data,
    leads: leadsQ.isError ? undefined : leadsQ.data,
    tasks: tasksQ.isError ? undefined : tasksQ.data,
    nextMeeting: meetingQ.isError ? undefined : meetingQ.data,
    paused: !canManage ? null : pausedQ.isError ? undefined : pausedQ.data,
    now: new Date(),
  };
  const cards = homeCards(input);
  const upToDate = homeUpToDate(input);
  // R6: the cards wait for every source of this role, so they never pop in one by one with a guessed order.
  // isLoading (not isPending): a read that is off for this role does not keep the skeleton forever.
  const roleSources =
    role === "leader"
      ? [setup === undefined && !setupError, onboarding === undefined && !onboardingError]
      : role === "ae"
        ? [staleQ.isLoading, tasksQ.isLoading, repliesQ.isLoading, meetingQ.isLoading]
        : [leadsQ.isLoading, tasksQ.isLoading, repliesQ.isLoading];
  const loading =
    !me ||
    (input.hasOrg &&
      (homeQ.isPending || queueQ.isPending || pausedQ.isLoading || roleSources.some(Boolean)));

  const scope = homeScope(data?.deals ?? [], { leader, userId });
  const today = localDay(new Date());
  const meetings = data?.meetings ?? [];
  const firstName = me?.profile?.full_name?.split(" ")[0] ?? "";
  const hello = firstName ? `Hola, ${firstName}` : "Hola";
  const headline = homeHeadline({
    ...scope,
    decisions: queueCount(queueQ.data?.items ?? []),
    partial: !!queueQ.data?.failed.length,
    meetingsToday: meetings.filter(
      (m) => !!m.scheduled_at && localDay(new Date(m.scheduled_at)) === today,
    ).length,
    money: fmt,
    fallback: "",
  });

  return (
    <div className="mx-auto max-w-[900px] px-4 pb-28 pt-6 sm:px-5 md:px-10 md:pt-14">
      <header>
        <p className="lede">{hello}</p>
        <h1 className="display mt-1 text-balance">¿Qué movemos hoy?</h1>
        <AskNokko
          paused={ai.paused}
          resumes={ai.resumes}
          owner={roles.includes("owner")}
          excluded={excluded}
        />
      </header>
      {loading ? (
        <HomeCardsSkeleton />
      ) : cards.length ? (
        <HomeCards cards={cards} />
      ) : upToDate ? (
        <div className="mt-8 md:mt-10">
          <Empty illustration="dia" title="Estás al día">
            Pregúntale a Nokko qué preparar.
          </Empty>
        </div>
      ) : null}
      {input.hasOrg && (
        <section aria-labelledby="meanwhile-title" className="mt-8 md:mt-12">
          <h2 id="meanwhile-title" className="head">
            Mientras tanto
          </h2>
          {/* P1: the conclusion opens «Mientras tanto»; with no data there is no line, never an invented number. */}
          {data && headline && <p className="lede mt-1 max-w-[64ch]">{headline}</p>}
          <div className="mt-4">
            <TodayInbox
              meetings={meetings}
              budget={budget}
              controls={<BudgetPicker value={budget} onChange={pickBudget} />}
            />
          </div>
        </section>
      )}
    </div>
  );
}

/** «¿Cuánto tiempo tienes?»: 15 min · 30 min · 1 h. «Hoy» shows only what fits; the rest waits, paused. */
function BudgetPicker({
  value,
  onChange,
}: {
  value: TimeBudget;
  onChange: (b: TimeBudget) => void;
}) {
  const hint = TIME_BUDGETS.find((b) => b.id === value)?.hint;
  return (
    <div
      role="radiogroup"
      aria-label="Tiempo disponible hoy"
      className="flex items-center gap-1"
      title={hint}
    >
      {TIME_BUDGETS.map((b) => {
        const on = b.id === value;
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(b.id)}
            className={`min-h-9 rounded-full border px-3 text-xs md:min-h-7 ${on ? "border-accent-brand bg-accent-brand-soft font-medium text-accent-text" : "border-hairline text-ink-mid hover:text-ink"}`}
          >
            {b.label}
          </button>
        );
      })}
    </div>
  );
}
