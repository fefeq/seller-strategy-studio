import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { OnboardingViews } from "@/components/onboarding/views";
import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { useOnboarding, asJson } from "@/hooks/use-onboarding";
import { jsonObject } from "@/lib/json";
import { DepthStep } from "@/components/onboarding/steps";
import { PipelineStep } from "@/components/onboarding/pipeline";
import { SourcesStep } from "@/components/onboarding/sources";
import { ReadingStep } from "@/components/onboarding/reading";
import { parseSourceStatuses } from "@/lib/onboarding-source-refs";
import { sourceStates, sourcesLine } from "@/lib/onboarding-source-states";
import { BlocksStep } from "@/components/onboarding/blocks";
import { BusinessLinesStep } from "@/components/onboarding/business-lines-step";
import { BasicsStep } from "@/components/onboarding/basics-step";
import { GuestOnboarding } from "@/components/onboarding/guest";
import { askConfirm } from "@/components/confirm-dialog";
import { EMPTY_PROPOSAL, type SetupProposal } from "@/lib/setup-extraction";
import { proposedLines } from "@/lib/proposed-lines";
import type { Diagnosis, DiagnosisInput } from "@/lib/gtm-diagnosis";
import {
  basicsComplete,
  basicsNotes,
  lineNameFromBasics,
  maturityView,
  parseBasics,
  proposalFromBasics,
  type Basics,
} from "@/lib/onboarding-basics";
import {
  backToSourcesNeedsConfirm,
  nextStepAfterDiagnosis,
  openStep,
  stepReachable,
  STEP_IDS,
  type BlockId,
  type BlockState,
  type Depth,
  type Finding,
  type Opinion,
  type Step,
} from "@/lib/onboarding";

const LABELS: Record<Step, string> = {
  basics: "Lo básico",
  depth: "Profundidad",
  sources: "Tus fuentes",
  reading: "Lectura",
  diagnosis: "Líneas de negocio",
  blocks: "Revisión",
  roadmap: "El pipeline que necesitas",
};

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Puesta en marcha — Nokko" },
      {
        name: "description",
        content: "De tu web y tus documentos a una estrategia GTM aprobada, a tu ritmo.",
      },
      { property: "og:title", content: "Puesta en marcha — Nokko" },
      {
        property: "og:description",
        content: "De tu web y tus documentos a una estrategia GTM aprobada, a tu ritmo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Onboarding,
});

function Onboarding() {
  const { data: me } = useMe();
  const leader = !!me?.roles.some((r) => r === "owner" || r === "sales_leader");
  const pre = useOnboarding();
  const saved = (pre.data?.step as Step) ?? "basics";
  const {
    data: session,
    save,
    orgId,
    basics: rawBasics,
  } = useOnboarding({
    poll: saved === "reading",
  });
  const basics = parseBasics(rawBasics);

  // P-061: until the saved session answers there is no «step»: a skeleton, never step 1 followed by a jump.
  if (!me || pre.isLoading)
    return (
      <Page eyebrow="Puesta en marcha" title="Puesta en marcha">
        <div role="status" aria-busy="true" className="space-y-3 py-4">
          <span className="sr-only">Cargando…</span>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </Page>
    );

  if (!leader)
    return (
      <Page eyebrow="Puesta en marcha" title="Lo esencial para empezar">
        <GuestOnboarding
          onDone={() => save({ step: "roadmap", completed_at: new Date().toISOString() })}
        />
      </Page>
    );

  const diag = jsonObject(session?.diagnosis ?? null) as unknown as {
    input: DiagnosisInput;
    result: Diagnosis;
  } | null;
  const proposal = (session?.proposal ?? null) as unknown as SetupProposal | null;
  const findings = (Array.isArray(session?.findings)
    ? session.findings
    : []) as unknown as Finding[];
  const opinions = (Array.isArray(session?.opinions)
    ? session.opinions
    : []) as unknown as Opinion[];
  const sources = (Array.isArray(session?.sources) ? session.sources : []) as unknown as string[];
  const blockStatus = (jsonObject(session?.block_status ?? null) ?? {}) as unknown as Partial<
    Record<BlockId, BlockState>
  >;
  const depth = (session?.depth as Depth) ?? "express";

  // P7: the ticket is never prefilled with a number the person did not give (no segment ACV as a default).
  const seg = proposal?.segments?.find((s) => s.acv_min != null);
  const initialDiag: DiagnosisInput = diag?.input ?? {
    model: "b2b",
    acv: 0,
    friction: seg && ["field", "strategic"].includes(seg.motion) ? "committee" : "self_serve",
    stage: "early",
  };
  const canOpen = (id: Step) =>
    stepReachable(id, {
      readJobId: session?.read_job_id ?? null,
      hasProposal: !!proposal,
      hasDiagnosis: !!diag,
      hasBasics: basicsComplete(basics),
      docsFirst: maturityView(basics.maturity).docsFirst,
    });
  // A step that cannot be opened yet (e.g. a new session on the old default «depth») shows the core questions (CA1).
  const step: Step = openStep(STEP_IDS.includes(saved) ? saved : "basics", canOpen);
  const saveBasics = (b: Basics) => save({ basics: asJson(b) });

  // Without a reading, the core answers still become a proposal to approve by blocks (never overwrites a real one).
  function skipReading() {
    const fromBasics = proposal ? null : proposalFromBasics(basics);
    return save({ step: "diagnosis", ...(fromBasics && { proposal: asJson(fromBasics) }) });
  }

  // D19: after a failed reading the review starts from an empty proposal and asks for what is missing.
  function skipFailedReading() {
    return save({ step: "diagnosis", ...(!proposal && { proposal: asJson(EMPTY_PROPOSAL) }) });
  }

  const statuses = parseSourceStatuses(session?.source_status);
  // E2: a quiet line on the next step once a reading finished (the job notes «Listo» at its end).
  const readLine = findings.some((f) => f.text.startsWith("Listo:"))
    ? sourcesLine(sourceStates(sources, findings, statuses, true))
    : null;

  // F-007: the stepper never drops a finished reading by accident; «Tus fuentes» asks before leaving the review behind.
  async function goTo(id: Step) {
    if (
      backToSourcesNeedsConfirm(id, step, {
        readJobId: session?.read_job_id ?? null,
        hasProposal: !!proposal,
      }) &&
      !(await askConfirm("¿Volver a tus fuentes?", {
        body: "Tu lectura ya terminó. Si lees de nuevo, la revisión empieza desde cero; tus líneas de negocio se mantienen.",
        confirmLabel: "Volver a tus fuentes",
        cancelLabel: "Seguir aquí",
      }))
    )
      return;
    await save({ step: id });
  }

  const frame = (title: string, children: ReactNode) => (
    <Page eyebrow="Puesta en marcha" title={title}>
      {leader && <OnboardingViews />}
      <ol className="mb-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-hairline pb-3 text-sm">
        {STEP_IDS.map((id, n) => (
          <li key={id}>
            <button
              // A finished reading has nothing to show: it would only bounce forward again.
              disabled={!canOpen(id) || (id === "reading" && id !== step && !!proposal)}
              onClick={() => void goTo(id)}
              className={
                id === step
                  ? "font-semibold text-ink underline underline-offset-4"
                  : canOpen(id)
                    ? "text-ink-mid"
                    : "text-ink-faint"
              }
            >
              {n + 1}. {LABELS[id]}
            </button>
          </li>
        ))}
      </ol>
      {children}
    </Page>
  );

  // These steps write their own headline (the conclusion of what they show).
  if (step === "reading")
    return (
      <ReadingStep
        jobId={session?.read_job_id ?? null}
        findings={findings}
        sources={sources}
        statuses={statuses}
        onNext={() => void save({ step: "diagnosis" })}
        onBack={() => void save({ step: "sources" })}
        onSkip={() => void skipFailedReading()}
        frame={frame}
      />
    );
  if (step === "blocks" && proposal)
    return (
      <BlocksStep
        key={orgId ?? "none"}
        proposal={proposal}
        opinions={opinions}
        archetype={diag?.result.archetype ?? null}
        status={blockStatus}
        findings={findings}
        sources={sources}
        statuses={statuses}
        onStatus={(s) => save({ block_status: asJson(s) })}
        onDone={() => void save({ step: "roadmap" })}
        frame={frame}
      />
    );
  if (step === "roadmap") return <PipelineStep diagnosis={diag?.result ?? null} frame={frame} />;

  return frame(
    "Tu estrategia GTM, a tu ritmo",
    <>
      {step === "basics" && (
        <BasicsStep
          key={orgId ?? "none"}
          initial={basics}
          website={me?.currentOrg?.website ?? ""}
          ai={{ ok: true, reason: null }}
          onSave={saveBasics}
          onNext={(b) => save({ basics: asJson(b), step: "depth" })}
          onDocsFirst={(b) => save({ basics: asJson(b), depth: "standard", step: "sources" })}
        />
      )}
      {step === "depth" && (
        <DepthStep
          value={(session?.depth as Depth) ?? null}
          onPick={(d) => save({ depth: d, step: "sources" })}
        />
      )}
      {step === "sources" && (
        <SourcesStep
          depth={depth}
          notes={basicsNotes(basics)}
          hint={maturityView(basics.maturity).sourcesHint}
          onStarted={(jobId, src) =>
            save({ step: "reading", read_job_id: jobId, sources: asJson(src) })
          }
          onSkip={() => skipReading()}
        />
      )}
      {step === "diagnosis" && readLine && (
        <p className="mb-4 text-sm text-ink-mid">
          Lectura terminada: {readLine.charAt(0).toLowerCase() + readLine.slice(1)}
        </p>
      )}
      {step === "diagnosis" && (
        <BusinessLinesStep
          key={orgId ?? "none"}
          orgId={orgId ?? null}
          roles={me?.roles ?? []}
          initial={initialDiag}
          proposed={proposedLines(proposal)}
          suggestedName={lineNameFromBasics(basics)}
          onDiscardProposed={(name) =>
            proposal &&
            save({
              proposal: asJson({
                ...proposal,
                business_lines: (proposal.business_lines ?? []).filter((l) => l.name !== name),
              }),
            })
          }
          saveDiagnosis={async (d) => {
            if (!(await save({ diagnosis: asJson(d) })))
              throw new Error("No se pudo guardar tu diagnóstico personal. Reintenta.");
          }}
          onNext={(d) => save({ step: nextStepAfterDiagnosis(!!proposal), diagnosis: asJson(d) })}
        />
      )}
    </>,
  );
}
