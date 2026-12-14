import { useId } from "react";
import { Dotted, WinRateOptions, WinRateReferenceLine } from "@/components/win-rate-reference";
import { benchmarkById, benchmarkLabel, hasOwnWinRate, percent } from "@/lib/win-rate-benchmark";
import { WIN_RATE_WINDOWS } from "@/lib/unit-economics";
import type { Actuals } from "@/lib/pipeline-real";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/native-select";
import type { Billing, Missing, ReviewItem, Typed } from "@/lib/review-items";
import { parseAmount } from "@/lib/review-items";
import { BILLING_LABELS } from "@/lib/deal-lines";

const WHY: Record<Missing, string> = {
  price: "Sin precio no se crea. Si es un plan gratis, escribe 0.",
  win_rate: "Sin win rate no entra en la cuenta. Más de 0 y hasta 100.",
  quota: "Sin cuota no puedo calcular tu pipeline.",
};

/** The datum no source gave (D9, D15): a dashed field in the row of its point, with its unit and why it matters. */
export function MissingField({
  item,
  typed,
  currency,
  real,
  onChange,
}: {
  item: ReviewItem & { needs: Missing };
  typed: Typed;
  currency: string;
  /** The segment's own closed deals; undefined while unknown, so nothing appears to then disappear (F-012 E6). */
  real?: Pick<Actuals, "winRate" | "closedSample"> | undefined;
  onChange: (t: Typed) => void;
}) {
  const id = useId();
  const raw = typed.value ?? "";
  const n = parseAmount(raw);
  // F-010: 0 is a valid price (a free plan); the quota and the win rate need more than 0.
  const invalid =
    raw.trim() !== "" &&
    (n == null || (item.needs !== "price" && n <= 0) || (item.needs === "win_rate" && n > 100));
  const label =
    item.needs === "price"
      ? `Precio (${currency})`
      : item.needs === "quota"
        ? `Cuota del trimestre (${currency})`
        : "Win rate (%)";
  // A price a source already gave only lacks its period.
  const askValue = item.needs !== "price" || item.args.price == null;
  const askBilling = item.needs === "price" && item.args.billing == null;
  const reference = benchmarkById(typed.reference);
  return (
    <div className="mt-2 flex flex-wrap items-end gap-3">
      {askValue && (
        <label htmlFor={id} className="text-xs text-ink-mid">
          {label}
          <Input
            id={id}
            className="mt-1 h-11 w-44 border-dashed border-ink-faint tabular-nums md:h-9"
            inputMode="decimal"
            aria-label={`${label} · ${item.label}`}
            aria-invalid={invalid || undefined}
            value={raw}
            onChange={(e) => onChange({ ...typed, value: e.target.value, reference: undefined })}
          />
        </label>
      )}
      {askBilling && (
        <label className="text-xs text-ink-mid">
          Cobro
          <NativeSelect
            className="mt-1 block"
            aria-label={`Cobro · ${item.label}`}
            value={typed.billing ?? ""}
            onChange={(e) => onChange({ ...typed, billing: e.target.value as Billing | "" })}
          >
            <option value="">Elige</option>
            {Object.entries(BILLING_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <p className={`pb-2 text-xs ${invalid ? "text-state-alarm" : "text-ink-mid"}`}>
        {WHY[item.needs]}
      </p>
      {item.needs === "win_rate" && real && !hasOwnWinRate(real) && (
        <div className="basis-full">
          <WinRateOptions
            selected={reference?.id}
            onPick={(b) => onChange({ ...typed, value: String(b.value), reference: b.id })}
          />
          {reference && (
            <p className="text-meta mt-1 !text-ink">
              Referencia elegida:{" "}
              <span className="whitespace-nowrap">{benchmarkLabel(reference)}</span>. Puedes
              cambiarla.
            </p>
          )}
        </div>
      )}
      {item.needs === "win_rate" && real && hasOwnWinRate(real) && (
        <div className="basis-full">
          {real.winRate != null && (
            <p className="text-sm tabular-nums text-ink">
              <Dotted
                parts={[
                  `Win rate real: ${percent(Math.round(real.winRate))}`,
                  `${real.closedSample} ${real.closedSample === 1 ? "cerrado" : "cerrados"}`,
                  WIN_RATE_WINDOWS.ultimos365.label.toLowerCase(),
                ]}
              />
            </p>
          )}
          {/* 12 px apart: the company's figure and the market's must not read as a pair (S5). */}
          <WinRateReferenceLine className="mt-3" />
        </div>
      )}
    </div>
  );
}
