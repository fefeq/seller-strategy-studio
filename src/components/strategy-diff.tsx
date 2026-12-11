// specs/bucle-visible D6, D16 (dirección A), DESIGN.md P16: «Antes | Propuesto» (or «Antes | Después») per field, with the
// human label of every field and never a raw key. Figures as `metric`, text as body; an indigo 3 px rule only over
// «Propuesto», ink 2 px over «Después». «Antes» is never struck through. At most 3 fields in view, then «y N campos más».
import { useState } from "react";
import { fieldLabel, FIELD_TYPES, shownValue } from "@/lib/strategy-labels";
import type { ChangeTable } from "@/lib/strategy-execute";

const MAX_SHOWN = 3;

export function StrategyDiff({
  table,
  op,
  values,
  before,
  after = "Propuesto",
}: {
  table: ChangeTable;
  op: "create" | "update" | string;
  values: Record<string, unknown>;
  /** What each field held; ignored for a create («No existe»). */
  before: Record<string, unknown> | null | undefined;
  after?: "Propuesto" | "Después";
}) {
  const [all, setAll] = useState(false);
  const keys = Object.keys(values);
  const shown = all ? keys : keys.slice(0, MAX_SHOWN);
  const rule =
    after === "Propuesto" ? "border-t-[3px] border-t-primary" : "border-t-2 border-t-ink";
  return (
    <div className="mt-3 space-y-3">
      {shown.map((k) => {
        const label = fieldLabel(table, k);
        const figure = FIELD_TYPES[table]?.[k] === "number";
        const value = (v: string, muted: boolean) => (
          <p
            className={`mt-1 min-w-0 break-words ${figure ? "metric" : "text-body text-sm"} ${muted ? "text-ink-mid" : ""}`}
          >
            {v}
          </p>
        );
        return (
          <div
            key={k}
            role="group"
            aria-label={`${label}, antes y ${after.toLowerCase()}`}
            className="min-w-0"
          >
            <p className="text-meta">{label}</p>
            <div className="mt-1 grid grid-cols-2 gap-4">
              <div className="min-w-0 pt-2">
                <p className="eyebrow">Antes</p>
                {value(op === "create" ? "No existe" : shownValue(before?.[k]), true)}
              </div>
              <div className={`min-w-0 pt-2 ${rule}`}>
                <p className="eyebrow">{after}</p>
                {value(shownValue(values[k]), false)}
              </div>
            </div>
          </div>
        );
      })}
      {keys.length > MAX_SHOWN && !all && (
        <button
          type="button"
          className="text-sm underline underline-offset-4"
          onClick={() => setAll(true)}
        >
          y {keys.length - MAX_SHOWN} {keys.length - MAX_SHOWN === 1 ? "campo más" : "campos más"}
        </button>
      )}
    </div>
  );
}
