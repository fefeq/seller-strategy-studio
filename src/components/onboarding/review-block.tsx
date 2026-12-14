import { useState, type ReactNode, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field } from "@/components/setup/ai-fill";
import { MissingField } from "@/components/onboarding/missing-field";
import { PositioningLines } from "@/components/positioning-lines";
import { LEVEL_LABEL, type Level, type Opinion } from "@/lib/onboarding";
import { fillItem, type ReviewItem, type Typed } from "@/lib/review-items";
import type { Actuals } from "@/lib/pipeline-real";
import { MISSING_WAIT, pointFacts } from "@/lib/review-facts";

export type BlockFinding = { text: string; source: string | null };

/** Fields of an item the person never edits by hand. */
const HIDDEN = new Set(["segment_id", "business_line_id", "example_accounts"]);

/** What the reading found for this block, each line with its level and source (CA2, P13). */
function WhatIRead({
  findings,
  level,
  opinion,
}: {
  findings: BlockFinding[];
  level: Level;
  opinion: Opinion | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="rounded-md bg-paper-sunk p-4 text-sm">
      <p className="eyebrow">Lo que leí ({findings.length})</p>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="md:hidden"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Ocultar fuentes" : "Ver fuentes"}
      </Button>
      <div className={open ? "" : "max-md:hidden"}>
        {!findings.length && (
          <p className="mt-2 text-ink-mid">No leí nada concreto sobre este bloque.</p>
        )}
        <ul className="mt-2 space-y-3">
          {findings.map((f, i) => (
            <li key={i} className="min-w-0 [overflow-wrap:anywhere]">
              <span className="line-clamp-2 text-ink">{f.text}</span>
              <span className="mt-1 block text-xs text-ink-mid">
                {LEVEL_LABEL[level]} · {f.source ? `Fuente: ${f.source}` : "Sin fuente atribuida"}
              </span>
            </li>
          ))}
        </ul>
        {opinion && (
          <p className="mt-3 border-t border-hairline pt-3 text-xs text-ink-mid">
            {opinion.persona} (C-Levels): {opinion.text}
          </p>
        )}
      </div>
    </aside>
  );
}

/**
 * The open block of the review (direction «Tarjeta con la cuenta»): the only white surface, with how many points are
 * saved on top and the same number on the primary button.
 */
export function ReviewBlock({
  headingRef,
  position,
  total,
  title,
  items,
  off,
  typed,
  currency,
  findings,
  level,
  opinion,
  lineLabel,
  realWinRate,
  notice,
  blockedReason,
  busy,
  last,
  onToggle,
  onType,
  onEdit,
  onApprove,
  onSkip,
  onRedo,
}: {
  headingRef?: Ref<HTMLHeadingElement>;
  position: number;
  total: number;
  title: string;
  items: ReviewItem[];
  off: Set<string>;
  typed: Record<string, Typed>;
  currency: string;
  findings: BlockFinding[];
  level: Level;
  opinion?: Opinion;
  /** The business line a segment goes to (onboarding-v3 D13). */
  lineLabel?: (it: ReviewItem) => string | null;
  /** The closed deals behind a segment point; undefined while unknown (F-012). */
  realWinRate?: (it: ReviewItem) => Pick<Actuals, "winRate" | "closedSample"> | undefined;
  /** Shown above the points (the currency to confirm). */
  notice?: ReactNode;
  blockedReason?: string | null;
  busy: boolean;
  /** The last pending block leads to the pipeline. */
  last: boolean;
  onToggle: (key: string) => void;
  onType: (key: string, t: Typed) => void;
  onEdit: (it: ReviewItem, path: string[], value: string) => void;
  onApprove: () => void;
  onSkip: () => void;
  onRedo: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const n = items.filter((i) => !off.has(i.key) && fillItem(i, typed[i.key] ?? {})).length;
  const waiting = (["price", "win_rate", "quota"] as const).flatMap((kind) => {
    const k = items.filter(
      (i) => i.needs === kind && !off.has(i.key) && !fillItem(i, typed[i.key] ?? {}),
    ).length;
    return k ? [`${k} ${MISSING_WAIT[kind][k === 1 ? 0 : 1]}`] : [];
  });
  const reason = blockedReason ?? (n ? null : "Marca al menos un punto o salta el bloque");
  const verb = last ? "ver tu pipeline" : "seguir";
  return (
    <Card className="@container p-4 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">
            Bloque {position} de {total}
          </p>
          <h2 ref={headingRef} tabIndex={-1} className="head mt-1 outline-none">
            {title}
          </h2>
        </div>
        <div className="shrink-0 text-right">
          <p aria-live="polite">
            <span className="metric">
              {n} de {items.length}
            </span>
            <span className="block text-xs text-ink-mid">se guardan</span>
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" disabled={busy}>
                Más acciones
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onRedo}>Rehacer con IA</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {notice}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 @[720px]:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="min-w-0 divide-y divide-hairline">
          {items.map((it) => {
            const dropped = off.has(it.key);
            const line = lineLabel?.(it);
            const body = (
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="block font-medium text-ink">{it.label}</span>
                {it.tool === "update_positioning" ? (
                  <PositioningLines fields={it.args.fields} />
                ) : (
                  <span className="mt-1 block whitespace-pre-line text-sm tabular-nums text-ink-mid">
                    {pointFacts(it, currency)}
                  </span>
                )}
                {line && <span className="mt-1 block text-xs text-ink-mid">{line}</span>}
                {it.exists && (
                  <span className="mt-1 block text-sm font-medium text-ink">
                    Ya está en Productos
                  </span>
                )}
                {dropped && <span className="mt-1 block text-xs">No se guarda</span>}
              </span>
            );
            return (
              <li key={it.key} className="py-3">
                <div className={`flex items-start gap-3 ${dropped ? "opacity-60" : ""}`}>
                  {it.exists ? (
                    <div className="flex min-h-11 min-w-0 flex-1 gap-3 pl-7">{body}</div>
                  ) : (
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer gap-3">
                      <Checkbox
                        className="mt-1"
                        aria-label={it.label}
                        checked={!dropped}
                        onCheckedChange={() => onToggle(it.key)}
                      />
                      {body}
                    </label>
                  )}
                  {!it.exists && it.tool !== "set_currency" && !it.key.startsWith("wr-") && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="shrink-0"
                      aria-label={`Editar ${it.label}`}
                      aria-expanded={editing === it.key}
                      onClick={() => setEditing(editing === it.key ? null : it.key)}
                    >
                      Editar
                    </Button>
                  )}
                </div>
                {it.needs && !dropped && (
                  <div className="pl-7">
                    <MissingField
                      item={{ ...it, needs: it.needs }}
                      typed={typed[it.key] ?? {}}
                      currency={currency}
                      real={it.needs === "win_rate" ? realWinRate?.(it) : undefined}
                      onChange={(t) => onType(it.key, t)}
                    />
                  </div>
                )}
                {editing === it.key && (
                  <div
                    className={`mt-3 grid gap-2 ${it.tool === "update_positioning" ? "" : "sm:grid-cols-2"}`}
                  >
                    {Object.entries(it.args).flatMap(([k, v]) => {
                      if (HIDDEN.has(k)) return [];
                      if (v && typeof v === "object")
                        return Object.entries(v as Record<string, unknown>).map(([k2, v2]) => (
                          <Field
                            key={`${k}.${k2}`}
                            label={k2}
                            value={v2}
                            multiline={it.tool === "update_positioning"}
                            onChange={(x) => onEdit(it, [k, k2], x)}
                          />
                        ));
                      return [
                        <Field key={k} label={k} value={v} onChange={(x) => onEdit(it, [k], x)} />,
                      ];
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <WhatIRead findings={findings} level={level} opinion={opinion} />
      </div>
      <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] -mx-4 mt-4 border-t border-hairline bg-card px-4 py-3 md:static md:mx-0 md:px-0 md:pb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-mid">
            Se guardan {n} de {items.length}
            {waiting.length ? ` · ${waiting.join(" · ")}` : ""}
          </p>
          <div className="flex w-full gap-2 md:w-auto">
            <Button variant="outline" disabled={busy} onClick={onSkip}>
              Saltar por ahora
            </Button>
            <Button className="flex-1 md:flex-none" disabled={busy || !!reason} onClick={onApprove}>
              {busy ? "Guardando…" : n ? `Aprobar ${n} y ${verb}` : `Aprobar y ${verb}`}
            </Button>
          </div>
        </div>
        {reason && <p className="mt-2 text-xs text-ink-mid md:text-right">{reason}</p>}
      </div>
    </Card>
  );
}
