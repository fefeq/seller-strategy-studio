// specs/avisos-cupo CA2 (diseno.md E3–E8; DESIGN P10, P22): the one notice for connections paused by the daily limit,
// on top of Leads and Entrada de leads. With today's quota used up or close to it, reactivating alone would pause it
// again, so the first action raises the limit. Only whoever manages connections gets the actions.
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/fields";
import { errorText } from "@/lib/errors";
import {
  isLimitPaused,
  limitForFullSend,
  MAX_DAILY_LIMIT,
  NOT_UPDATED,
  quotaTight,
  usedToday,
} from "@/lib/intake-pause";

export type PausedSource = {
  id: string;
  name: string;
  kind: string;
  active: boolean;
  paused_reason: string | null;
  daily_limit: number;
  max_per_request: number;
  day_count: number;
  day_date: string | null;
};

const SHOWN = 3;
// On the notice's paper a disabled button needs an edge in the dark theme (DESIGN §7).
const BUTTON =
  "h-11 w-full md:h-10 md:w-auto dark:disabled:border dark:disabled:border-hairline-firm";

// A figure («N de M») never breaks across lines.
const Num = ({ children }: { children: React.ReactNode }) => (
  <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{children}</span>
);

export function PauseNotice({
  sources,
  canManage,
  focus,
}: {
  sources: PausedSource[];
  canManage: boolean;
  /** Entrada's row asked to decide here: show that connection and focus its limit. `n` changes on every click. */
  focus?: { id: string; n: number } | null;
}) {
  const paused = sources.filter(isLimitPaused);
  const asked = paused.find((s) => s.id === focus?.id);
  const ordered =
    asked && !paused.slice(0, SHOWN).includes(asked)
      ? [asked, ...paused.filter((s) => s !== asked)]
      : paused;
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  useEffect(() => {
    if (focus) inputs.current[focus.id]?.focus();
  }, [focus]);
  if (!paused.length) return null;
  const several = paused.length > 1;
  return (
    <Alert className="mb-6 p-4 md:p-5">
      <p className="text-body [overflow-wrap:anywhere]">
        <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-state-watch" />
        <span className="font-semibold text-state-watch">En pausa</span>
        <span className="text-ink-mid"> · </span>
        <span className="font-semibold text-ink">
          {several ? `${paused.length} conexiones` : paused[0]!.name}
        </span>
      </p>
      {several && (
        <p className="measure-body mt-2 text-body text-ink-mid">
          Se pausaron por su límite diario. Los envíos se rechazan hasta que{" "}
          {canManage ? "las reactives" : "se reactiven"}.
        </p>
      )}
      <ul className={several ? "divide-y divide-hairline" : ""}>
        {ordered.slice(0, SHOWN).map((s, i) => (
          <PausedRow
            // The field starts again from the new minimum when the figures change.
            key={`${s.id}:${s.daily_limit}:${limitForFullSend(s)}`}
            source={s}
            several={several}
            primary={i === 0}
            canManage={canManage}
            inputRef={(el) => (inputs.current[s.id] = el)}
          />
        ))}
      </ul>
      {paused.length > SHOWN && (
        <p className="pt-2 text-body">
          <Link to="/leads/entrada" className="text-accent-text underline underline-offset-2">
            y {paused.length - SHOWN} más
          </Link>
        </p>
      )}
      {!canManage && (
        <p className="measure-body mt-2 text-body text-ink-mid">
          Pídele a un Owner, Sales Leader o Marketing que {several ? "las reactive" : "la reactive"}
          .
        </p>
      )}
    </Alert>
  );
}

function PausedRow({
  source: s,
  several,
  primary,
  canManage,
  inputRef,
}: {
  source: PausedSource;
  several: boolean;
  primary: boolean;
  canManage: boolean;
  inputRef: (el: HTMLInputElement | null) => void;
}) {
  const qc = useQueryClient();
  const used = usedToday(s);
  const left = s.daily_limit - used;
  const tight = quotaTight(s);
  const minimum = limitForFullSend(s);
  const [limit, setLimit] = useState(String(minimum));
  const [busy, setBusy] = useState(false);
  const raised = /^\d+$/.test(limit) ? Number(limit) : NaN;
  const canRaise = raised >= minimum && raised > s.daily_limit && raised <= MAX_DAILY_LIMIT;
  const hintId = `limit-hint-${s.id}`;
  // With the warning under it, the figure is said there and not twice.
  const warns = tight && canManage;

  async function reactivate(daily_limit?: number) {
    setBusy(true);
    const { data, error } = await supabase
      .from("lead_sources")
      .update({ active: true, paused_reason: null, ...(daily_limit ? { daily_limit } : {}) })
      .eq("id", s.id)
      .select("id");
    if (error) toast.error(errorText(error));
    else if (!data?.length) toast.error(NOT_UPDATED);
    await qc.invalidateQueries({ queryKey: ["lead-sources"] });
    setBusy(false);
  }
  const main = primary ? "default" : "outline";
  const today = (
    <Num>
      {used} de {s.daily_limit}
    </Num>
  );

  return (
    <li className="grid grid-cols-[minmax(0,1fr)] gap-3 py-2 last:pb-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-6">
      <div className="min-w-0 space-y-2">
        <p className="measure-body text-body text-ink-mid [overflow-wrap:anywhere]">
          {several ? (
            <>
              <span className="font-semibold text-ink">{s.name}</span> ·{" "}
              <span className="whitespace-nowrap">Hoy: {today}</span>
            </>
          ) : (
            <>
              {/* Paused does not mean full now: a send that did not fit, a new day or a raised limit. */}
              {left <= 0 ? (
                <>
                  Llegó a su límite de <Num>{s.daily_limit}</Num> filas por día.
                </>
              ) : (
                <>
                  Se pausó por su límite diario, que hoy es de <Num>{s.daily_limit}</Num> filas.
                </>
              )}{" "}
              Los envíos se rechazan hasta que {canManage ? "la reactives" : "se reactive"}.
              {!warns && (
                <>
                  {" "}
                  <span className="whitespace-nowrap">Hoy: {today}.</span>
                </>
              )}
            </>
          )}
        </p>
        {warns && (
          <>
            <p className="measure-body text-body text-ink-mid">
              {!several && <>Hoy ya entraron {today}. </>}
              Si la reactivas sin subir el límite,{" "}
              {left <= 0 ? (
                "cualquier envío"
              ) : (
                <>
                  un envío de más de <Num>{left}</Num> {left === 1 ? "fila" : "filas"}
                </>
              )}{" "}
              la vuelve a pausar.
            </p>
            <div className="w-28">
              <Field label="Límite diario">
                <Input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={limit}
                  aria-invalid={!canRaise}
                  aria-describedby={hintId}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </Field>
            </div>
            <p
              id={hintId}
              className={`text-meta tabular-nums ${canRaise ? "text-ink-mid" : "font-medium text-state-watch"}`}
            >
              {canRaise
                ? `Para que entre un envío completo: al menos ${minimum}.`
                : raised > MAX_DAILY_LIMIT || s.daily_limit >= MAX_DAILY_LIMIT
                  ? `El máximo es ${MAX_DAILY_LIMIT} filas por día.`
                  : `Pon al menos ${minimum} para que entre un envío completo.`}
            </p>
          </>
        )}
      </div>
      {canManage && (
        <div className="flex flex-col gap-2 md:items-end">
          {tight ? (
            <>
              <Button
                variant={main}
                className={BUTTON}
                disabled={busy || !canRaise}
                onClick={() => reactivate(raised)}
              >
                Subir límite y reactivar
              </Button>
              <Button
                variant="ghost"
                className={BUTTON}
                disabled={busy}
                onClick={() => reactivate()}
              >
                Reactivar igual
              </Button>
            </>
          ) : (
            <Button variant={main} className={BUTTON} disabled={busy} onClick={() => reactivate()}>
              Reactivar
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
