// specs/sugerencias-contexto CA3, DESIGN P23: decide every suggestion of one signal at once. It sits below the
// buttons of the open one, has no shortcut, and only asks the engine: the server still decides each item.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { QueueEngine } from "@/components/queue/use-queue-decisions";
import { IconText } from "@/components/icon-text";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { LIST_FADE, useListFade } from "@/hooks/use-list-fade";
import { useMe } from "@/hooks/use-me";
import type { QueueItem } from "@/lib/decision-queue";
import { actionLabel, signalGroup, type SignalGroup } from "@/lib/suggestion-signal";

type Props = {
  current: QueueItem;
  /** What the queue shows now. */
  items: QueueItem[];
  engine: QueueEngine;
  whereOf: (item: QueueItem) => string | null;
  /** The phone card: 44 px buttons and the list in a bottom sheet. */
  card?: boolean;
};

export function SignalGroupBlock({ current, items, engine, whereOf, card = false }: Props) {
  const roles = useMe().data?.roles ?? [];
  const group = signalGroup(current, items, roles);
  if (!group || engine.pendingGroup(group.detector)) return null;
  return <Block key={group.detector} group={group} engine={engine} whereOf={whereOf} card={card} />;
}

/** «Ver cuáles»: its own component so the fade watches the list from the moment it opens. */
function GroupList({
  members,
  out,
  toggle,
  whereOf,
  card,
}: {
  members: QueueItem[];
  out: ReadonlySet<string>;
  toggle: (key: string) => void;
  whereOf: (item: QueueItem) => string | null;
  card: boolean;
}) {
  const scroll = useListFade<HTMLUListElement>();
  return (
    <ul
      {...scroll}
      className={`overflow-y-auto ${card ? "max-h-[50vh] px-4" : "max-h-60"} ${LIST_FADE}`}
    >
      {members.map((m) => (
        <li key={m.key}>
          <label
            className={`flex cursor-pointer items-center gap-3 border-b border-hairline ${card ? "min-h-12" : "min-h-10"}`}
          >
            <Checkbox checked={!out.has(m.key)} onCheckedChange={() => toggle(m.key)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">{m.title}</span>
              {/* What approving it writes comes first: it is what the person is saying yes to. */}
              <span className="block truncate text-meta">
                {[m.kind === "suggestion" ? actionLabel(m.row.action) : null, whereOf(m)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function Block({
  group,
  engine,
  whereOf,
  card,
}: {
  group: SignalGroup;
  engine: QueueEngine;
  whereOf: (item: QueueItem) => string | null;
  card: boolean;
}) {
  const [out, setOut] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const marked = group.members.filter((m) => !out.has(m.key));
  const n = marked.length;
  const k = group.excluded;
  const decide = (verdict: "yes" | "no") => {
    setOpen(false);
    engine.decideGroup(group.detector, marked, verdict);
  };
  const toggle = (key: string) =>
    setOut((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const list = (
    <GroupList members={group.members} out={out} toggle={toggle} whereOf={whereOf} card={card} />
  );

  const size = card ? "default" : "sm";
  const grow = card ? "h-11 flex-1" : "";
  const which = (verb: string) =>
    n === 0 ? `${verb} el grupo` : n === 1 ? `${verb} 1` : `${verb} las ${n}`;
  const named = (verb: string) => `${which(verb)}${n > 1 ? " sugerencias" : ""} con esta señal`;
  const buttons = (
    <>
      <Button
        variant="outline"
        size={size}
        className={grow}
        disabled={!n}
        aria-label={named("Aprobar")}
        onClick={() => decide("yes")}
      >
        {which("Aprobar")}
      </Button>
      <Button
        variant="ghost"
        size={size}
        className={grow}
        disabled={!n}
        aria-label={named("Descartar")}
        onClick={() => decide("no")}
      >
        {which("Descartar")}
      </Button>
    </>
  );
  const seeWhich = (
    <Button
      variant="ghost"
      size={size}
      className={`[&_svg]:transition-transform data-[state=open]:[&_svg]:rotate-180 ${card ? "h-11 w-full" : ""}`}
    >
      <IconText icon={ChevronDown}>Ver cuáles</IconText>
    </Button>
  );

  return (
    <section
      aria-label="Decidir en grupo"
      data-group-open={open && !card ? "" : undefined}
      className="mt-5 border-t border-hairline pt-5"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <p aria-live="polite" className="text-sm text-ink-mid">
        {n ? (
          <>
            Esta señal se repite en <span className="metric-s text-ink">{n}</span>{" "}
            {n === 1 ? "sugerencia" : "sugerencias"}.
          </>
        ) : (
          "Ninguna marcada."
        )}
      </p>
      {card ? (
        <>
          <div className="mt-3">
            <Drawer open={open} onOpenChange={setOpen}>
              <DrawerTrigger asChild>{seeWhich}</DrawerTrigger>
              <DrawerContent aria-describedby={undefined}>
                <DrawerTitle className="px-4 py-3 text-sm font-semibold">
                  Sugerencias con esta señal
                </DrawerTitle>
                {list}
                <div className="flex gap-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                  {buttons}
                </div>
              </DrawerContent>
            </Drawer>
          </div>
          <div className="mt-2 flex gap-2">{buttons}</div>
        </>
      ) : (
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <CollapsibleTrigger asChild>{seeWhich}</CollapsibleTrigger>
            <div className="flex flex-wrap gap-2">{buttons}</div>
          </div>
          <CollapsibleContent className="mt-2">{list}</CollapsibleContent>
        </Collapsible>
      )}
      {k > 0 && (
        <p className="mt-3 text-meta">
          {k === 1
            ? "1 queda fuera: tiene un cambio propuesto, un formulario, gasta saldo o está asignada a otra persona."
            : `${k} quedan fuera: tienen un cambio propuesto, un formulario, gastan saldo o están asignadas a otra persona.`}
        </p>
      )}
    </section>
  );
}
