import { positioningLines } from "@/lib/setup-extraction";

/** F-009 (specs/uat-fede-1): a proposed positioning read as «**Campo:** valor», one field per line, the whole text. */
export function PositioningLines({ fields }: { fields: unknown }) {
  const lines = positioningLines(
    fields && typeof fields === "object" ? (fields as Record<string, unknown>) : {},
  );
  if (!lines.length) return <span className="mt-1 block text-sm text-ink-mid">sin dato</span>;
  return (
    <dl className="mt-1 space-y-1.5 text-sm text-ink-mid" aria-label="Campos del posicionamiento">
      {lines.map((l) => (
        <div key={l.key} className="[overflow-wrap:anywhere]">
          <dt className="inline font-semibold text-ink">{l.label}:</dt>{" "}
          <dd className="inline">{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}
