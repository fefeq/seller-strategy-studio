// F-012 (specs/benchmark-win-rate): the cited market reference for a win rate, the same block in the onboarding and in
// the segments editor. A quiet help: nothing is chosen until the person chooses, and the primary button stays «Guardar».
import { Fragment, useId, type ReactNode } from "react";
import { Check, ExternalLink } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { Toggle } from "@/components/ui/toggle";
import {
  BENCHMARK_EXPLAINED,
  BENCHMARK_URL,
  WIN_RATE_BENCHMARKS,
  benchmarkLabel,
  benchmarkReferenceParts,
  benchmarkStudyParts,
  type BenchmarkId,
  type WinRateBenchmark,
} from "@/lib/win-rate-benchmark";

/** «a · b · c» where a line may break only before a «·», which stays with what follows it. */
export function Dotted({ parts }: { parts: ReactNode[] }) {
  return parts.map((part, i) =>
    i === 0 ? (
      <Fragment key={i}>{part}</Fragment>
    ) : (
      <Fragment key={i}>
        {" "}
        <span className="whitespace-nowrap">· {part}</span>
      </Fragment>
    ),
  );
}

export function StudyLink() {
  return (
    <a
      href={BENCHMARK_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent-text underline underline-offset-2"
    >
      <IconText icon={ExternalLink} className="flex-row-reverse align-text-bottom">
        Ver estudio
      </IconText>
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

export function WinRateOptions({
  selected,
  disabled,
  onPick,
}: {
  selected?: BenchmarkId | undefined;
  disabled?: boolean;
  onPick: (b: WinRateBenchmark) => void;
}) {
  const label = useId();
  return (
    <div>
      <p id={label} className="text-sm text-ink">
        Elige una referencia de mercado o escribe el tuyo:
      </p>
      <div role="group" aria-labelledby={label} className="mt-2 flex flex-wrap gap-2">
        {WIN_RATE_BENCHMARKS.map((b) => (
          <Toggle
            key={b.id}
            variant="outline"
            className="h-11 px-4 text-ink tabular-nums md:h-10"
            disabled={disabled}
            pressed={selected === b.id}
            onPressedChange={() => onPick(b)}
          >
            {selected === b.id ? (
              <IconText icon={Check}>{benchmarkLabel(b)}</IconText>
            ) : (
              benchmarkLabel(b)
            )}
          </Toggle>
        ))}
      </div>
      <p className="text-meta measure-body mt-2 !text-ink-mid">{BENCHMARK_EXPLAINED}</p>
      <p className="text-meta mt-1">
        <Dotted parts={[...benchmarkStudyParts(), <StudyLink />]} />
      </p>
    </div>
  );
}

/** With closed deals of its own, the reference is only this line (CA3, S5): no buttons, colours or comparison. */
export function WinRateReferenceLine({ className = "" }: { className?: string }) {
  return (
    <p className={`text-meta ${className}`}>
      <Dotted parts={[...benchmarkReferenceParts(), <StudyLink />]} />
    </p>
  );
}
