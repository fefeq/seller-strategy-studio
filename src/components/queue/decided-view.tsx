// specs/sugerencias-contexto CA2: «Decididas», read only. Same book and geometry as the queue, no buttons to decide.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { QueueWhy } from "@/components/queue/queue-why";
import { ScreenState } from "@/components/page";
import { useRecordNames } from "@/components/suggestions";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import { loadDecided, type Decided, type DecidedState } from "@/lib/decided-suggestions";
import { assertSessionOpen, retryWhileOpen } from "@/lib/session-ending";
import { originLabel } from "@/lib/suggestion-signal";

const COLS = "grid grid-cols-[7.375rem_minmax(0,1fr)_5.5rem] items-center gap-3 px-3";
// Discarding is not an alarm: its dot is neutral and the word carries the meaning (P10).
const DOT: Record<DecidedState, string> = {
  Aprobada: "bg-state-ok",
  Hecha: "bg-state-ok",
  Aplicada: "bg-state-ok",
  "Más tarde": "bg-state-watch",
  Descartada: "bg-ink-faint",
};
const D4_NOTE = "En las sugerencias operativas guardamos solo el estado y la fecha.";

const day = (iso: string | null, year = false) =>
  iso
    ? new Intl.DateTimeFormat("es-ES", {
        day: "numeric",
        month: "short",
        ...(year ? { year: "numeric" as const } : {}),
      }).format(new Date(iso))
    : "sin dato";

const HEAD = (
  <div aria-hidden className={`${COLS} border-b py-2`}>
    <span className="eyebrow">Estado</span>
    <span className="eyebrow">Qué</span>
    <span className="eyebrow text-right">Fecha</span>
  </div>
);
const BOOK =
  "grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] overflow-hidden rounded-2xl border bg-card shadow-soft";

/** P2: the skeleton has the geometry of what it stands for: header, rows of 52 and the panel. */
function BookSkeleton({ mobile }: { mobile: boolean }) {
  const rows = Array.from({ length: 8 }, (_, i) => (
    <div key={i} className={`border-b border-hairline px-3 py-3 ${mobile ? "h-16" : "h-13"}`}>
      <Skeleton className="h-4 w-3/4 rounded-full" />
    </div>
  ));
  if (mobile)
    return <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">{rows}</div>;
  return (
    <div className={BOOK}>
      <div className="min-w-0 border-r">
        {HEAD}
        {rows}
      </div>
      <div className="space-y-4 p-6">
        <Skeleton className="h-3 w-32 rounded-full" />
        <Skeleton className="h-6 w-3/4 rounded-full" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    </div>
  );
}

function useDecided() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  const userId = me?.user.id;
  const roles = me?.roles ?? [];
  return useQuery({
    // Under «suggestions»: deciding something refreshes it too.
    queryKey: ["suggestions", "decided", orgId, userId, roles.join(",")],
    enabled: !!orgId && !!userId,
    retry: retryWhileOpen(1),
    queryFn: async () => {
      assertSessionOpen();
      return loadDecided(supabase, { orgId: orgId!, userId: userId!, roles });
    },
  });
}

function State({ state }: { state: DecidedState }) {
  return (
    <span className="flex min-w-0 items-center gap-2 text-xs text-ink-mid">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[state]}`} />
      {state}
    </span>
  );
}

function What({ row }: { row: Decided }) {
  return (
    <span className="min-w-0">
      <span className="block truncate font-medium">{row.item.title}</span>
      {!row.strategic && (
        <span className="block truncate text-meta">Señal: {originLabel(row.item)}</span>
      )}
      {row.strategic && (
        <span className="block truncate text-meta">
          Decidió {row.decidedBy ?? "sin dato"}
          {row.reason ? ` · Motivo: ${row.reason}` : ""}
        </span>
      )}
    </span>
  );
}

function Detail({ row, where }: { row: Decided; where: string | null }) {
  return (
    <section
      aria-label="Detalle de lo decidido"
      className="max-h-[calc(100vh-15rem)] min-w-0 overflow-y-auto p-6"
    >
      <p className="eyebrow">
        {[row.state, day(row.decidedAt, true), where].filter(Boolean).join(" · ")}
      </p>
      <h2 className="mt-2 break-words font-sans text-xl font-semibold leading-tight">
        {row.item.title}
      </h2>
      {row.strategic && (
        <dl className="mt-3 divide-y divide-hairline border-y border-hairline text-sm">
          {[
            ["Decidió", row.decidedBy ?? "sin dato"],
            ["Cuándo", day(row.decidedAt, true)],
            ["Motivo", row.reason ?? "Sin motivo escrito"],
          ].map(([term, value]) => (
            <div key={term} className="flex justify-between gap-3 py-1.5">
              <dt className="text-ink-mid">{term}</dt>
              <dd className="min-w-0 break-words text-right">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <QueueWhy item={row.item} asking={false} />
    </section>
  );
}

export function DecidedView() {
  const { data, isPending, isError, refetch } = useDecided();
  const mobile = useIsMobile();
  const [selected, setSelected] = useState<string | null>(null);
  const rows = data?.rows ?? [];
  const names = useRecordNames(
    rows.flatMap((r) => (r.item.kind === "suggestion" ? [r.item.row] : [])),
  );
  const whereOf = (r: Decided) => (r.item.kind === "suggestion" ? names(r.item.row) : null);
  const noStrategy = data?.hiddenStrategy ? (
    <p className="text-meta">Tu rol no ve las decisiones de estrategia.</p>
  ) : null;

  if (!data)
    return (
      <ScreenState
        isPending={isPending}
        error={
          isError
            ? new Error("No pudimos cargar lo que decidiste. Revisa tu conexión y reintenta.")
            : null
        }
        refetch={refetch}
        skeleton="table"
        pending={<BookSkeleton mobile={mobile} />}
      >
        {null}
      </ScreenState>
    );
  if (!rows.length)
    return (
      <div className="space-y-2 border-t border-hairline py-8">
        <p className="text-meta">
          Todavía no decidiste nada. Lo que apruebes o descartes aparecerá aquí.
        </p>
        {noStrategy}
      </div>
    );

  const picked = rows.find((r) => r.id === selected);
  const current = picked ?? rows[0]!;
  const foot = (
    <div className="space-y-1 border-t px-3 py-2">
      <p className="text-meta">{D4_NOTE}</p>
      {noStrategy}
    </div>
  );
  const list = (
    <ul
      aria-label="Lo que ya decidiste"
      className={mobile ? "" : "max-h-[calc(100vh-20rem)] min-h-72 flex-1 overflow-y-auto"}
    >
      {rows.map((r) => {
        const on = !mobile && r.id === current.id;
        return (
          <li key={r.id} className="border-b border-hairline last:border-b-0">
            <button
              type="button"
              aria-current={on ? "true" : undefined}
              onClick={() => setSelected(r.id)}
              className={`relative w-full cursor-pointer text-left text-sm ${mobile ? "min-h-16 space-y-1 px-3 py-2" : `${COLS} min-h-13 py-1`} ${on ? "bg-paper-sunk" : "hover:bg-paper-sunk/60"}`}
            >
              {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-primary" />}
              {mobile ? (
                <>
                  <What row={r} />
                  <span className="flex justify-between gap-3">
                    <State state={r.state} />
                    <span className="text-meta tabular-nums">{day(r.decidedAt)}</span>
                  </span>
                </>
              ) : (
                <>
                  <State state={r.state} />
                  <What row={r} />
                  <span className="text-right text-meta tabular-nums">{day(r.decidedAt)}</span>
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );

  if (mobile)
    return (
      <>
        <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
          {list}
          {foot}
        </div>
        <Drawer open={!!picked} onOpenChange={(o) => !o && setSelected(null)}>
          <DrawerContent aria-describedby={undefined}>
            <DrawerTitle className="sr-only">Detalle de lo decidido</DrawerTitle>
            {picked && <Detail row={picked} where={whereOf(picked)} />}
          </DrawerContent>
        </Drawer>
      </>
    );
  return (
    <div className={BOOK}>
      <div className="flex min-w-0 flex-col border-r">
        {HEAD}
        {list}
        {foot}
      </div>
      <Detail key={current.id} row={current} where={whereOf(current)} />
    </div>
  );
}
