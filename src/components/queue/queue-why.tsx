// «Por qué ahora» of every kind of item, shared by the detail of the book and by the card.
import { Link } from "@tanstack/react-router";
import { PilotSteps } from "@/components/queue/pilot-steps";
import type { QueueActionsApi } from "@/components/queue/queue-actions";
import { StrategyBadge, StrategyEvidence } from "@/components/strategy-evidence";
import { StrategyDiff } from "@/components/strategy-diff";
import { Input } from "@/components/ui/input";
import { causalChain, signalLine } from "@/lib/daily-queue";
import type { QueueItem } from "@/lib/decision-queue";
import { linkTarget } from "@/lib/proactive/resolve";
import { SETUP_QUESTION, questionText } from "@/lib/setup-questions";
import { WRITABLE, type ChangeTable } from "@/lib/strategy-execute";
import { askOverwrite, basedOn } from "@/lib/strategy-labels";
import { parseStrategy, type StrategyMeta } from "@/lib/strategy-suggestions";
import { signalLabel, splitSignal } from "@/lib/suggestion-signal";

const asTable = (t: string | null | undefined): ChangeTable | null =>
  t && t in WRITABLE ? (t as ChangeTable) : null;

/** P16: «Qué pasó» · «Antes | Propuesto» · «Si aceptas», for a review proposal. */
function Proposal({ m }: { m: StrategyMeta }) {
  const table = asTable(m.change?.table);
  return (
    <>
      {!!m.why?.happened.length && (
        <>
          <h4 className="mt-3 text-sm font-medium">Qué pasó</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {m.why.happened.map((h) => (
              <li key={h} className="break-words">
                {h}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-1 text-meta">{basedOn(m.sample_size)}</p>
      {m.change && table && (
        <StrategyDiff
          table={table}
          op={m.change.op}
          values={m.change.values}
          before={m.why?.before}
        />
      )}
      {m.why?.if_accepted && (
        <p className="mt-3 break-words text-sm">
          <span className="font-medium">Si aceptas: </span>
          {m.why.if_accepted}
        </p>
      )}
    </>
  );
}

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

/** DESIGN P9: «Por qué ahora» on `paper-edge`, radius 16. */
const BOX = "mt-4 rounded-xl bg-paper-edge p-4";
const LINK = "mt-3 inline-block text-sm underline underline-offset-4 hover:text-foreground";

export function QueueWhy({
  item,
  api,
  asking,
  card = false,
}: {
  item: QueueItem;
  /** Absent when only reading («Decididas»): no input to decide with. */
  api?: QueueActionsApi;
  asking: boolean;
  /** The card clamps long text to three lines and keeps the evidence folded. */
  card?: boolean;
}) {
  const clamp = card ? "line-clamp-3" : "";
  const text = `mt-1 whitespace-pre-line break-words text-sm text-ink-mid ${clamp}`;
  if (item.kind === "suggestion") {
    const s = item.row;
    const strategy = parseStrategy(s.strategy);
    const causal = causalChain(s);
    const signal = causal ? signalLine(causal) : null;
    const target = linkTarget(s.link);
    const body = s.detector === SETUP_QUESTION ? questionText(s.body) : s.body;
    // CA1: every operational suggestion opens with its signal; the datum is the body's own words.
    const operational = strategy ? null : splitSignal(body ?? "");
    const datum = signal ?? operational?.datum ?? "sin dato";
    const below = operational && !signal ? operational.rest : body;
    return (
      <>
        <div className={BOX}>
          <h3 className="text-sm font-medium">Por qué ahora</h3>
          {(operational || signal) && (
            <p className={`mt-1 break-words text-sm ${card ? "line-clamp-2" : ""}`}>
              <span className="text-ink-mid">Señal: </span>
              {operational && (
                <>
                  <span className="font-semibold">{signalLabel(s.detector)}</span>
                  {" · "}
                </>
              )}
              <span className={operational ? undefined : "font-medium"}>{datum}</span>
            </p>
          )}
          {causal?.pedagogyReason && (
            <p className="mt-1 break-words text-sm text-ink-mid">
              <span className="font-medium text-ink">Por qué este ángulo ahora: </span>
              {causal.pedagogyReason}
            </p>
          )}
          {strategy?.change ? (
            <Proposal m={strategy} />
          ) : below ? (
            <p className={text}>{below}</p>
          ) : null}
          {strategy && (
            <div onPointerDown={(e) => e.stopPropagation()}>
              <StrategyBadge m={strategy} />
              <StrategyEvidence m={strategy} defaultOpen={!card && !strategy.change} />
            </div>
          )}
          {target && (
            <Link to={target.to} search={target.search} className={LINK}>
              Abrir el registro
            </Link>
          )}
        </div>
        {strategy && api && (
          <Input
            key={s.id}
            className="mt-4"
            maxLength={500}
            defaultValue={api.reasonOf(s.id) ?? ""}
            onChange={(e) => api.setReason(s.id, e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            placeholder="Motivo (opcional)"
            aria-label="Motivo de tu decisión (opcional)"
          />
        )}
      </>
    );
  }
  // Reading only happens for suggestions; every other kind is read with its actions.
  if (!api) return null;
  if (item.kind === "pilot")
    return (
      <>
        <p className="mt-4 text-sm text-ink-mid">
          El piloto automático dejó {item.steps.length === 1 ? "este paso" : "estos pasos"} listo
          {item.steps.length === 1 ? "" : "s"}
          {item.accountName ? ` para ${item.accountName}` : ""}. No se ejecuta nada hasta que lo
          confirmes.
        </p>
        <PilotSteps
          steps={item.steps}
          removed={api.removedOf(item.key)}
          onToggle={(id) => api.toggleStep(item.key, id)}
        />
      </>
    );
  return (
    <div className={BOX}>
      <h3 className="text-sm font-medium">Por qué ahora</h3>
      {item.kind === "action" && (
        <>
          <p className={text}>
            {item.origin} dejó esta acción lista. No se ejecuta hasta que la confirmes.
          </p>
          {item.spend.spends && (
            <p className="mt-1 text-sm">
              Gasta: <span className="font-medium tabular-nums">{item.spend.text}</span>
              <span className="text-ink-mid"> · según el historial medido de tu empresa</span>
            </p>
          )}
        </>
      )}
      {item.kind === "approval" &&
        (item.move ? (
          <>
            <dl className="mt-1 text-sm">
              {[
                ["Deal", item.move.deal],
                ["Pasa a", item.move.stage],
              ].map(([term, value]) => (
                <div key={term} className="flex gap-2">
                  <dt className="text-ink-mid">{term}:</dt>
                  <dd className="min-w-0 break-words font-medium">{value ?? "sin dato"}</dd>
                </div>
              ))}
            </dl>
            {(!item.move.deal || !item.move.stage) && (
              <p className="mt-2 text-sm text-state-alarm">
                No puedo decirte qué se movería, así que no se puede aplicar desde aquí.
              </p>
            )}
            <Link to="/deals" search={{ deal: item.move.dealId }} className={LINK}>
              Abrir el deal
            </Link>
          </>
        ) : (
          <>
            <p className={text}>{item.approval.evidence || "Sin evidencia escrita."}</p>
            {item.approval.kind === "stage_change" && (
              <p className="mt-1 text-meta">Aplicarla no mueve ningún deal.</p>
            )}
          </>
        ))}
      {item.kind === "change" && item.proposedBy && (
        <p className="mt-1 text-sm font-medium">Propuesto por {item.proposedBy}</p>
      )}
      {item.kind === "change" &&
        (item.change.op === "manual" ? (
          <p className={text}>
            Propuesta sin valor que escribir: aplícala a mano y márcala con «Lo hice a mano».
          </p>
        ) : asTable(item.change.target_table) ? (
          <>
            <StrategyDiff
              table={asTable(item.change.target_table)!}
              op={item.change.op}
              values={record(item.change.values)}
              before={record(item.change.base)}
            />
            <p className="mt-3 text-meta">Podrás deshacerlo durante 24 horas.</p>
          </>
        ) : (
          <p className={text}>Propuesta sobre un bloque que ya no se puede escribir.</p>
        ))}
      {asking && item.kind === "change" && asTable(item.change.target_table) && (
        <p role="alert" className="mt-3 break-words text-sm font-medium">
          {askOverwrite(
            asTable(item.change.target_table)!,
            record(item.change.values),
            record(item.change.base),
          )}
        </p>
      )}
    </div>
  );
}
