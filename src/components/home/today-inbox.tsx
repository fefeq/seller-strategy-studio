// Ronda 2B: «Hoy» in Inicio. It opens with the queue in one line (QueueSummary, nothing is decided here) and lists what
// is attended — meetings, tasks and replies — in clean rows with a colored dot and the kind in words. Order and rows
// are pure in src/lib/today-inbox.ts (tested).
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAgent } from "@/components/agent";
import { IconText } from "@/components/icon-text";
import { errorText } from "@/lib/errors";
import { AGENT_ICON } from "@/lib/nav";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { QueueSummary } from "@/components/home/queue-summary";
import { KIND_LABEL, mergeInbox, type InboxItem, type InboxKind } from "@/lib/today-inbox";
import { BudgetPauseLine } from "@/components/home/budget-pause-line";
import { StrategyWeekLine } from "@/components/home/strategy-week-line";
import { pausedNote, splitByBudget, type TimeBudget } from "@/lib/daily-queue";

const MAX_ROWS = 8;

// One categorical color per kind (series palette): red, amber and green stay reserved for state.
const DOT: Record<InboxKind, string> = {
  reunion: "bg-series-1",
  tarea: "bg-series-3",
  respuesta: "bg-series-5",
};

type Meeting = {
  id: string;
  title: string;
  scheduled_at: string | null;
  account_id: string | null;
};

export function TodayInbox({
  meetings,
  budget,
  controls,
}: {
  meetings: Meeting[];
  /** V2 time budget: only the highest-signal rows that fit; the rest stays paused, never overdue. */
  budget?: TimeBudget;
  /** Shown beside the «Hoy» title (the time selector). */
  controls?: ReactNode;
}) {
  const { data: me } = useMe();
  const userId = me?.user.id;
  const orgId = me?.currentOrg?.org_id;
  const { data: tasks } = useQuery({
    queryKey: ["today-inbox", userId],
    enabled: !!userId,
    queryFn: async () =>
      (
        await supabase
          .from("tasks")
          .select("id,title,due_date,created_at,account_id")
          .eq("done", false)
          .eq("owner_id", userId!)
          .limit(50)
      ).data ?? [],
  });
  // Replies only exist with a linked mailbox; without one the row is not shown at all.
  const { data: replies } = useQuery({
    queryKey: ["home-replies", orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const { data: link } = await supabase
        .from("mailbox_links")
        .select("status")
        .eq("org_id", orgId!)
        .maybeSingle();
      if (!link || link.status === "disconnected") return undefined;
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const { count } = await supabase
        .from("inbox_replies")
        .select("id", { count: "exact", head: true })
        .gte("received_at", since);
      return count ?? 0;
    },
  });
  const today = new Date().toISOString().slice(0, 10);
  const items = mergeInbox({ tasks: tasks ?? [], meetings, replies }, today);
  const { shown, paused } = budget
    ? splitByBudget(items, budget)
    : { shown: items.slice(0, MAX_ROWS), paused: 0 };
  const note = pausedNote(paused);
  return (
    <section aria-labelledby="today-title">
      <div
        data-tour="home-today"
        className="mb-2 flex flex-wrap items-baseline justify-between gap-3"
      >
        <h2 id="today-title" className="section-title">
          Hoy
        </h2>
        {controls}
      </div>
      <StrategyWeekLine />
      <BudgetPauseLine />
      <QueueSummary />
      {shown.length === 0 ? (
        <p className="border-t border-hairline py-6 text-sm text-ink-mid">
          Sin reuniones, tareas ni respuestas para hoy.
        </p>
      ) : (
        <ul className="divide-y divide-hairline border-y border-hairline">
          {shown.map((i) => (
            <li key={i.id}>
              <Row item={i} />
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-2 text-xs text-ink-mid">{note}</p>}
    </section>
  );
}

function meta(i: InboxItem) {
  if (i.kind === "reunion" && i.at)
    return `${KIND_LABEL.reunion} · ${new Date(i.at).toLocaleTimeString("es-ES", { timeStyle: "short" })}`;
  if (i.kind === "tarea" && i.priority === 1) return "Tarea · vence hoy";
  return KIND_LABEL[i.kind];
}

function Row({ item: i }: { item: InboxItem }) {
  const body = (
    <>
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[i.kind]}`} />
      <span className="min-w-0 flex-1 truncate">{i.title}</span>
      <span
        className={`shrink-0 text-xs ${i.priority === 1 && i.kind !== "reunion" ? "text-signal" : "text-ink-mid"}`}
      >
        {meta(i)}
      </span>
    </>
  );
  const cls = "flex min-h-10 items-center gap-3 px-1 py-2 text-sm";
  if (i.href)
    return (
      <Link to={i.href} className={`${cls} hover:bg-paper-sunk`}>
        {body}
      </Link>
    );
  if (i.accountId)
    return (
      <Link
        to="/accounts/$id"
        params={{ id: i.accountId }}
        className={`${cls} hover:bg-paper-sunk`}
      >
        {body}
      </Link>
    );
  // A loose task (no account, no link) is no dead end: ask the agent about it or mark it done from the row.
  return (
    <div className={`${cls} flex-wrap`}>
      {body}
      {i.kind === "tarea" && <LooseTaskActions item={i} />}
    </div>
  );
}

function LooseTaskActions({ item: i }: { item: InboxItem }) {
  const qc = useQueryClient();
  const { open: openAgent } = useAgent();
  const taskId = i.id.replace(/^t:/, "");
  const markDone = async () => {
    const { error } = await supabase.from("tasks").update({ done: true }).eq("id", taskId);
    if (error) return toast.error(errorText(error));
    await qc.invalidateQueries({ queryKey: ["today-inbox"] });
    toast.success("Tarea marcada como hecha.");
  };
  return (
    <span className="flex shrink-0 gap-1">
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          openAgent({
            prompt: `Ayúdame con esta tarea: «${i.title}». Dime qué haría falta para cerrarla.`,
          })
        }
      >
        <IconText icon={AGENT_ICON}>Pedir al agente</IconText>
      </Button>
      <Button size="sm" variant="ghost" onClick={markDone}>
        <IconText icon={Check}>Marcar como hecha</IconText>
      </Button>
    </span>
  );
}
