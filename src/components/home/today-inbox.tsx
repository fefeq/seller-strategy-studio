// Ronda 2B + ui-amigable capa 3: «Hoy» in «Mientras tanto» of Inicio. It opens with the queue in one line (QueueSummary,
// nothing is decided here) and lists what is attended — meetings, tasks and replies — in rows on `paper-edge`, radius
// 16, with a 36 px area circle and the kind in words (DESIGN §6). Order and rows are pure in src/lib/today-inbox.ts
// (tested). The tasks and replies reads are shared with the cards of Inicio (same query keys, one request).
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Check, ListTodo, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAgent } from "@/components/agent";
import { IconText } from "@/components/icon-text";
import { errorText } from "@/lib/errors";
import { AGENT_ICON, NAV_ICONS } from "@/lib/nav";
import { supabase } from "@/integrations/supabase/client";
import { useHomeReplies, useTodayTasks } from "@/hooks/use-home-today";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { QueueSummary } from "@/components/home/queue-summary";
import {
  KIND_LABEL,
  localDay,
  mergeInbox,
  type InboxItem,
  type InboxKind,
} from "@/lib/today-inbox";
import { BudgetPauseLine } from "@/components/home/budget-pause-line";
import { StrategyWeekLine } from "@/components/home/strategy-week-line";
import { pausedNote, splitByBudget, type TimeBudget } from "@/lib/daily-queue";

const MAX_ROWS = 8;

// The circle takes the area of the group the row belongs to (DESIGN §12, 2026-12-13): a task is «Tu día», a meeting and
// a reply are selling. Never a state colour.
const CIRCLE: Record<InboxKind, { icon: LucideIcon; className: string }> = {
  reunion: { icon: CalendarDays, className: "bg-area-2-soft text-area-2" },
  tarea: { icon: ListTodo, className: "bg-area-1-soft text-area-1" },
  respuesta: { icon: NAV_ICONS["/replies"]!, className: "bg-area-2-soft text-area-2" },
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
  const { data: tasks } = useTodayTasks();
  const { data: replies } = useHomeReplies();
  const queue = useDecisionQueue();
  const today = localDay(new Date());
  const items = mergeInbox({ tasks: tasks ?? [], meetings, replies: replies ?? undefined }, today);
  const { shown, paused } = budget
    ? splitByBudget(items, budget)
    : { shown: items.slice(0, MAX_ROWS), paused: 0 };
  const note = pausedNote(paused);
  // D15 (V5): nothing to attend and nothing to decide (every source read) is one quiet line, without the time chips
  // that would have nothing to cut.
  const quiet =
    items.length === 0 &&
    !queue.isPending &&
    !queue.isError &&
    !!queue.data &&
    queue.data.failed.length === 0 &&
    queue.data.items.length === 0;
  return (
    <section id="hoy" aria-labelledby="today-title" className="scroll-mt-6">
      <div
        data-tour="home-today"
        className="mb-2 flex flex-wrap items-baseline justify-between gap-3"
      >
        <h2 id="today-title" className="section-title">
          Hoy
        </h2>
        {!quiet && controls}
      </div>
      <StrategyWeekLine />
      <BudgetPauseLine />
      {quiet ? (
        <p className="py-2 text-meta text-ink-mid">
          Nada espera tu decisión. Sin reuniones, tareas ni respuestas para hoy.
        </p>
      ) : (
        <QueueSummary />
      )}
      {quiet ? null : shown.length === 0 ? (
        <p className="py-4 text-meta text-ink-mid">Sin reuniones, tareas ni respuestas para hoy.</p>
      ) : (
        <ul className="mt-2 space-y-2">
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
  const c = CIRCLE[i.kind];
  const body = (
    <>
      <IconText
        icon={c.icon}
        circle="lg"
        circleClassName={c.className}
        className="min-w-0 flex-1 [&>span:last-child]:min-w-0 [&>span:last-child]:truncate"
      >
        {i.title}
      </IconText>
      <span
        className={`shrink-0 text-xs ${i.priority === 1 && i.kind !== "reunion" ? "text-signal" : "text-ink-mid"}`}
      >
        {meta(i)}
      </span>
    </>
  );
  const cls = "flex min-h-14 items-center gap-3 rounded-xl bg-paper-edge px-3 py-2.5 text-sm";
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
