// Sugerencias, the one queue (specs/cola-unica D1): the states of the screen, and the book or the deck over the same
// items and the same decision engine. It only reads (S12).
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Empty, ScreenState } from "@/components/page";
import { DecidedView } from "@/components/queue/decided-view";
import { useQueueActions } from "@/components/queue/queue-actions";
import { QueueBook } from "@/components/queue/queue-book";
import { QueueDeck } from "@/components/queue/queue-deck";
import { useQueueDecisions } from "@/components/queue/use-queue-decisions";
import { useRecheckSuggestions, useRecordNames } from "@/components/suggestions";
import { ExecuteDialog } from "@/components/strategy-execute";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { useIsMobile } from "@/hooks/use-mobile";
import { queueCount, SOURCE_NOUN, type QueueItem, type QueueSource } from "@/lib/decision-queue";

const GONE_MS = 8_000;

const SOURCE_OF: Record<QueueItem["kind"], QueueSource> = {
  suggestion: "suggestions",
  action: "actions",
  pilot: "actions",
  approval: "approvals",
  change: "strategy",
};

/** S10: says which source could not be read. Goes between the header and the «Para mí | Equipo» pills. */
export function PartialErrorStrip() {
  const { data, isError, refetch } = useDecisionQueue({ live: true });
  if (!data || (!isError && !data.failed.length)) return null;
  const nouns = new Intl.ListFormat("es").format(data.failed.map((s) => SOURCE_NOUN[s]));
  return (
    <Alert
      role="alert"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 bg-paper-alarm"
    >
      <p className="text-sm font-semibold text-state-alarm">
        {isError
          ? "No pude actualizar. Ves lo último que leí."
          : `No pude leer ${nouns}. Lo demás está abajo.`}
      </p>
      <Button size="sm" variant="outline" onClick={() => refetch()}>
        Reintentar
      </Button>
    </Alert>
  );
}

export type QueueViewName = "pending" | "decided";

/**
 * `initialKey`: the item a deep link opens (specs/bucle-visible D15); an unknown or decided one shows the queue.
 * `view` and `onView`: the route keeps «Por decidir | Decididas» in the URL; without them it lives here.
 */
export function QueueView({
  initialKey,
  view: routeView,
  onView,
}: {
  initialKey?: string;
  view?: QueueViewName;
  onView?: (view: QueueViewName) => void;
} = {}) {
  const [ownView, setOwnView] = useState<QueueViewName>("pending");
  const view = routeView ?? ownView;
  const setView = onView ?? setOwnView;
  const { data, dataUpdatedAt, isPending, isError, error, refetch } = useDecisionQueue({
    live: true,
  });
  const mobile = useIsMobile();
  const recheck = useRecheckSuggestions();
  const [selected, setSelected] = useState<string | null>(initialKey ?? null);
  const lastIndex = useRef(0);
  const engine = useQueueDecisions(setSelected);
  const api = useQueueActions(engine);
  const [gone, setGone] = useState<string | null>(null);

  const items = data?.items ?? [];
  // A refresh never reorders under the cursor: what is new goes to the end, what comes back keeps its place.
  const order = useRef<string[]>([]);
  const byKey = new Map(items.map((i) => [i.key, i]));
  for (const i of items) if (!order.current.includes(i.key)) order.current.push(i.key);
  const visible = order.current
    .map((k) => byKey.get(k))
    .filter((i): i is QueueItem => !!i && !engine.hidden.has(i.key));

  let index = visible.findIndex((i) => i.key === selected);
  if (index < 0) index = Math.max(0, Math.min(lastIndex.current, visible.length - 1));
  lastIndex.current = index;
  const current = visible[index];

  // E15: what was open and left without being decided here was decided somewhere else.
  const open = useRef<QueueItem | null>(null);
  const seen = useRef(data);
  useEffect(() => {
    const was = open.current;
    open.current = current ?? null;
    // The notice belongs to one read: the next different one takes it away.
    const changed = seen.current !== data;
    seen.current = data;
    if (!changed) return;
    const left =
      !!was &&
      !!data &&
      !data.items.some((i) => i.key === was.key) &&
      !engine.decidedHere(was.key) &&
      !data.failed.includes(SOURCE_OF[was.kind]);
    setGone(left ? was.title : null);
  }, [current, data, engine]);
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => setGone(null), GONE_MS);
    return () => clearTimeout(t);
  }, [gone]);

  // A decision whose refresh failed stays out until a good read says how it ended.
  const { settle } = engine;
  useEffect(() => settle(), [dataUpdatedAt, settle]);

  // Z undoes the last decision still in its window, at both widths and also when the list is already empty.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== "z") return;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      engine.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const names = useRecordNames(items.flatMap((i) => (i.kind === "suggestion" ? [i.row] : [])));
  const whereOf = (i: QueueItem) =>
    i.kind === "suggestion" ? names(i.row) : i.kind === "pilot" ? i.accountName : null;

  const complete = !!data && !data.failed.length && !isError;

  // P19: two pills for the view, never tabs (X9). Only what waits carries a count.
  const pills = (
    <ToggleGroup
      type="single"
      variant="outline"
      value={view}
      onValueChange={(v) => v && setView(v as QueueViewName)}
      aria-label="Vista"
      className="mb-4 w-full flex-nowrap md:w-auto md:justify-start"
    >
      <ToggleGroupItem value="pending" className="flex-1 md:flex-none">
        Por decidir
        {data ? <span className="tabular-nums">{queueCount(visible)}</span> : null}
      </ToggleGroupItem>
      <ToggleGroupItem value="decided" className="flex-1 md:flex-none">
        Decididas
      </ToggleGroupItem>
    </ToggleGroup>
  );
  if (view === "decided")
    return (
      <>
        {pills}
        <DecidedView />
      </>
    );

  return (
    <ScreenState isPending={isPending} error={data ? null : error} refetch={refetch}>
      {pills}
      {engine.results.map((r) => (
        <section
          key={r.id}
          aria-label="Resultado"
          className="mb-4 rounded-2xl border bg-card p-4 shadow-soft"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold">Resultado · {r.title}</h2>
            <Button size="sm" variant="ghost" onClick={() => engine.closeResult(r.id)}>
              Cerrar
            </Button>
          </div>
          <pre className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap font-sans text-sm [overflow-wrap:anywhere]">
            {r.text}
          </pre>
        </section>
      ))}
      {gone && (
        <p role="status" className="mb-3 text-sm text-ink-mid">
          Ya se decidió en otro lugar: «{gone}».
        </p>
      )}
      {current ? (
        mobile ? (
          <QueueDeck
            items={[...visible.slice(index), ...visible.slice(0, index)]}
            total={order.current.filter((k) => byKey.has(k) || engine.decidedHere(k)).length}
            api={api}
            engine={engine}
            whereOf={whereOf}
          />
        ) : (
          <QueueBook
            items={visible}
            current={current}
            onSelect={(key) => {
              setGone(null);
              setSelected(key);
            }}
            api={api}
            engine={engine}
            whereOf={whereOf}
          />
        )
      ) : engine.waiting > 0 ? (
        <p role="status" className="border-t border-hairline py-8 text-sm text-ink-mid">
          Se aplica en unos segundos. Todavía puedes deshacerlo.
        </p>
      ) : complete ? (
        <Empty
          illustration="al-dia"
          title="Estás al día"
          action={
            <Button onClick={recheck} data-tour="inbox-empty">
              Buscar sugerencias ahora
            </Button>
          }
          secondaryAction={
            <Button variant="outline" asChild>
              <Link to="/deals" search={{ deal: undefined }}>
                Ir al pipeline
              </Link>
            </Button>
          }
        >
          Te aviso aquí cuando detecte un riesgo, un paso del piloto o algo para aprobar.
        </Empty>
      ) : (
        <p className="border-t border-hairline py-8 text-sm text-ink-mid">
          En lo que pude leer no hay nada que decidir.
        </p>
      )}
      {api.completing && (
        <ExecuteDialog
          key={api.completing.id}
          s={api.completing}
          open
          onOpenChange={(o) => !o && api.closeForm()}
          reason={api.reasonOf(api.completing.id)}
        />
      )}
    </ScreenState>
  );
}
