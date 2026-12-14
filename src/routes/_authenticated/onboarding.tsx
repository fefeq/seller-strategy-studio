import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "@/hooks/use-me";
import { useOnboarding, asJson } from "@/hooks/use-onboarding";
import { useSaveCompanyWebsite } from "@/hooks/use-company-website";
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
import { OnboardingFrame, StepBar, type FrameOptions } from "@/components/onboarding/frame";
import { STEP_TITLES } from "@/components/onboarding/step-labels";
import { GuestOnboarding } from "@/components/onboarding/guest";
import { askConfirm } from "@/components/confirm-dialog";
import { EMPTY_PROPOSAL, type SetupProposal } from "@/lib/setup-extraction";
import { proposedLines } from "@/lib/proposed-lines";
import type { Diagnosis, DiagnosisInput } from "@/lib/gtm-diagnosis";
import {
  basicsComplete,
  basicsNotes,
  isBasicsView,
  lineNameFromBasics,
  maturityView,
  parseBasics,
  proposalFromBasics,
  type Basics,
  type BasicsView,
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

export const Route = createFileRoute("/_authenticated/onboarding")({
  // specs/ui-amigable capa 5 R6: the question of «Lo básico» on screen (back and forward move between questions).
  validateSearch: (s: Record<string, unknown>): { q?: BasicsView } =>
    isBasicsView(s.q) ? { q: s.q } : {},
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
  const saveWebsite = useSaveCompanyWebsite(orgId);
  // R7: the step the person entered on, and whether they moved since (then each new step focuses its h1).
  const [entered, setEntered] = useState<{ first: Step | null; moved: boolean }>({
    first: null,
    moved: false,
  });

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
  if (entered.first === null) setEntered({ first: step, moved: false });
  else if (!entered.moved && step !== entered.first)
    setEntered({ first: entered.first, moved: true });
  const moved = entered.moved || (entered.first !== null && step !== entered.first);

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

  // specs/ui-amigable capa 5 (P20): a bar of 7 segments that opens only reachable steps through `goTo` (F-007).
  const bar = (
    <StepBar
      step={step}
      // A finished reading has nothing to show: it would only bounce forward again.
      disabled={(id) => !canOpen(id) || (id === "reading" && id !== step && !!proposal)}
      onOpen={(id) => void goTo(id)}
    />
  );
  const frame = (title: string | null, children: ReactNode, opts: FrameOptions = {}) => (
    <OnboardingFrame
      bar={bar}
      narrow={step === "basics"}
      step={step}
      title={title ?? undefined}
      lede={opts.lede}
      aside={opts.aside}
      focusTitle={moved}
    >
      {children}
    </OnboardingFrame>
  );
  // Reading writes its own h1 (what it is doing); review and pipeline put their conclusion under the h1 (P1, D19).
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
  // V2: the form in the column and the aside «Tus fuentes» from the height of the piece; V7: the maturity hint as lede.
  if (step === "sources")
    return (
      <SourcesStep
        depth={depth}
        notes={basicsNotes(basics)}
        onStarted={(jobId, src) =>
          save({ step: "reading", read_job_id: jobId, sources: asJson(src) })
        }
        onSkip={() => skipReading()}
        layout={(main, aside) =>
          frame(STEP_TITLES.sources, main, {
            lede: maturityView(basics.maturity).sourcesHint,
            aside,
          })
        }
      />
    );

  return frame(
    step === "depth" ? STEP_TITLES.depth : step === "diagnosis" ? STEP_TITLES.diagnosis : null,
    <>
      {step === "basics" && (
        <BasicsStep
          key={orgId ?? "none"}
          initial={basics}
          website={me?.currentOrg?.website ?? ""}
          ai={{ ok: true, reason: null }}
          onSave={saveBasics}
          // D18: only an Owner may change the company (RLS «orgs update»); for the rest the web only feeds the reading.
          onSaveWebsite={me?.roles.includes("owner") ? saveWebsite : undefined}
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
    step === "depth" ? { lede: "Elige cuánto lee Nokko; con eso te propone tu estrategia." } : {},
  );
}
