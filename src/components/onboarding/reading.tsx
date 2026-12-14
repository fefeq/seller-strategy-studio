import { useEffect, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useMe } from "@/hooks/use-me";
import { isLimitError, limitAdvice } from "@/lib/budget-copy";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StateDot } from "@/components/state-dot";
import type { Finding } from "@/lib/onboarding";
import type { SourceStatus } from "@/lib/onboarding-source-refs";
import { SOURCE_STATE_LABEL, sourceStates, webLabel } from "@/lib/onboarding-source-states";
import { Globe } from "lucide-react";
import { IconText } from "@/components/icon-text";
import { progressText, readingPlan, readingProgress } from "@/lib/reading-progress";

/** How «Tus fuentes» names the web in the list it sends (sources.tsx); the row shows only the domain (N2). */
const WEB_PREFIX = "Web · ";
const STATE_DOT = { reading: "bg-accent-brand", read: "bg-state-ok", failed: "bg-state-alarm" };

/**
 * The reading (specs/onboarding-v2 CA1): only its progress and the state of each source, with nothing to confirm. When
 * it finishes it moves on by itself; the findings are reviewed once, inside their block.
 */
export function ReadingStep({
  jobId,
  findings,
  sources,
  statuses = [],
  onNext,
  onBack,
  onSkip,
  frame = (_title, children) => children,
}: {
  jobId: string | null;
  findings: Finding[];
  sources: string[];
  statuses?: SourceStatus[];
  onNext: () => void;
  onBack: () => void;
  onSkip?: () => void;
  frame?: (title: string, children: ReactNode) => ReactNode;
}) {
  const { data: job } = useQuery({
    queryKey: ["onboarding-job", jobId],
    enabled: !!jobId,
    refetchInterval: (q) =>
      q.state.data && ["done", "failed", "cancelled"].includes(q.state.data.status) ? false : 2000,
    queryFn: async () => {
      if (!jobId) return null;
      return (
        await supabase
          .from("background_jobs")
          .select("status,step,error,input")
          .eq("id", jobId)
          .maybeSingle()
      ).data;
    },
  });
  const { data: me } = useMe();
  const done = job?.status === "done";
  const failed = job?.status === "failed" || job?.status === "cancelled";

  const moved = useRef(false);
  useEffect(() => {
    if (!done || moved.current) return;
    moved.current = true;
    onNext();
  }, [done, onNext]);

  if (failed) {
    // The EUR limit stopped it: what to do depends on the role, and going on without the reading comes first.
    const limit = isLimitError(job?.error);
    const advice = limitAdvice(!!me?.roles.includes("owner"));
    const back = (
      <Button key="back" variant={limit && onSkip ? "outline" : "default"} onClick={onBack}>
        Volver a tus fuentes
      </Button>
    );
    const skip = onSkip && (
      <Button key="skip" variant={limit ? "default" : "outline"} onClick={onSkip}>
        Seguir sin lectura
      </Button>
    );
    return frame(
      "No pude terminar la lectura",
      <div
        role="alert"
        className="mx-auto w-full max-w-[640px] space-y-4 border-t border-hairline py-6"
      >
        <p>
          {limit
            ? "Has llegado al límite mensual de gasto en fuentes."
            : (job?.error ?? "La lectura se canceló antes de terminar.")}{" "}
          {limit &&
            (advice.owner ? (
              <Link to="/integrations" className="underline underline-offset-4">
                {advice.text}
              </Link>
            ) : (
              advice.text
            ))}
        </p>
        <p className="text-sm text-ink-mid">
          {limit
            ? "Puedes seguir sin lectura: en la revisión te pido lo que falte. O vuelve a tus fuentes."
            : "Vuelve a tus fuentes para corregirlas y leer de nuevo, o sigue sin lectura: en la revisión te pido lo que falte."}
        </p>
        <div className="flex flex-wrap gap-2">{limit ? [skip, back] : [back, skip]}</div>
      </div>,
    );
  }

  const step = job?.step ?? null;
  const progress = job && !done ? readingProgress(readingPlan(job.input), step) : null;
  const states = sourceStates(sources, findings, statuses, done);
  return frame(
    done ? "Lectura terminada" : "Estoy leyendo tus fuentes",
    <div className="mx-auto w-full max-w-[640px]">
      <p
        data-testid={progress ? "reading-progress" : undefined}
        className="head"
        aria-live="polite"
      >
        {done ? "Lectura terminada" : progress ? progressText(progress) : "Empezando a leer…"}
      </p>
      {progress && (
        <div
          role="progressbar"
          aria-label="Avance de la lectura"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.current}
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-paper-sunk dark:bg-hairline-firm"
        >
          <div
            className="h-full rounded-full bg-accent-brand transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${(Math.max(progress.current - 0.5, 0) / progress.total) * 100}%` }}
          />
        </div>
      )}
      <ul aria-label="Tus fuentes" className="mt-6 divide-y divide-hairline text-sm">
        {states.map((s) => (
          <li key={s.name} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {s.name.startsWith(WEB_PREFIX) ? (
                <IconText icon={Globe}>{webLabel(s.name.slice(WEB_PREFIX.length))}</IconText>
              ) : (
                s.name
              )}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 ${s.state === "failed" ? "text-state-alarm" : "text-ink-mid"}`}
            >
              <StateDot className={STATE_DOT[s.state]} />
              {SOURCE_STATE_LABEL[s.state]}
            </span>
          </li>
        ))}
      </ul>
      {!done && (
        <p className="mt-4 text-sm text-ink-mid">Puedes salir: te avisamos cuando termine.</p>
      )}
    </div>,
  );
}
