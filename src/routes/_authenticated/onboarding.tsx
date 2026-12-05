import { createFileRoute } from "@tanstack/react-router";
import { OnboardingViews } from "@/components/onboarding/views";
import { Page } from "@/components/page";
import { useMe } from "@/hooks/use-me";
import { useOnboarding, asJson } from "@/hooks/use-onboarding";
import { jsonObject } from "@/lib/json";
import { DepthStep, RoadmapStep } from "@/components/onboarding/steps";
import { SourcesStep } from "@/components/onboarding/sources";
import { ReadingStep } from "@/components/onboarding/reading";
import { parseSourceStatuses } from "@/lib/onboarding-source-refs";
import { BlocksStep } from "@/components/onboarding/blocks";
import { BusinessLinesStep } from "@/components/onboarding/business-lines-step";
import { BasicsStep } from "@/components/onboarding/basics-step";
import { AiKeyCard, useAiKey } from "@/components/ai-key-card";
import { aiReadiness } from "@/lib/ai-key";
import { GuestOnboarding } from "@/components/onboarding/guest";
import type { SetupProposal } from "@/lib/setup-extraction";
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
  nextStepAfterDiagnosis,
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
  reading: "Nokko lee",
  diagnosis: "Líneas de negocio",
  blocks: "Aprobar",
  roadmap: "Tu roadmap",
};

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Crea tu estrategia GTM — Nokko" },
      {
        name: "description",
        content: "De tu web y tus documentos a una estrategia GTM aprobada, a tu ritmo.",
      },
      { property: "og:title", content: "Crea tu estrategia GTM — Nokko" },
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
  // D5: the company's own AI key. While its state loads nothing is offered or blocked with a message.
  const aiKey = useAiKey();
  const ai = aiKey.isPending ? { ok: false, reason: null } : aiReadiness(aiKey.data);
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

  if (me && !leader)
    return (
      <Page eyebrow="Bienvenida" title="Lo esencial para empezar">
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
  const step: Step = canOpen(saved) ? saved : "basics";
  const saveBasics = (b: Basics) => save({ basics: asJson(b) });

  // Without a reading, the core answers still become a proposal to approve by blocks (never overwrites a real one).
  function skipReading() {
    const fromBasics = proposal ? null : proposalFromBasics(basics);
    return save({ step: "diagnosis", ...(fromBasics && { proposal: asJson(fromBasics) }) });
  }

  return (
    <Page eyebrow="Onboarding" title="Tu estrategia GTM, a tu ritmo">
      {leader && <OnboardingViews />}
      <ol className="mb-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-hairline pb-3 text-sm">
        {STEP_IDS.map((id, n) => (
          <li key={id}>
            <button
              disabled={!canOpen(id)}
              onClick={() => save({ step: id })}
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
      {step === "basics" && (
        <BasicsStep
          key={orgId ?? "none"}
          initial={basics}
          website={me?.currentOrg?.website ?? ""}
          ai={ai}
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
          ai={ai}
          aiKeyStep={<AiKeyCard variant="onboarding" />}
          onStarted={(jobId, src) =>
            save({ step: "reading", read_job_id: jobId, sources: asJson(src) })
          }
          onSkip={() => skipReading()}
        />
      )}
      {step === "reading" && (
        <ReadingStep
          jobId={session?.read_job_id ?? null}
          findings={findings}
          sources={sources}
          statuses={parseSourceStatuses(session?.source_status)}
          onNext={() => save({ step: "diagnosis" })}
          onBack={() => save({ step: "sources" })}
          onSkip={() => skipReading()}
          onChange={(p) =>
            save({
              ...(p.sources && { sources: asJson(p.sources) }),
              ...(p.findings && { findings: asJson(p.findings) }),
            })
          }
        />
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
      {step === "blocks" && proposal && (
        <BlocksStep
          proposal={proposal}
          opinions={opinions}
          archetype={diag?.result.archetype ?? null}
          status={blockStatus}
          onStatus={(s) => save({ block_status: asJson(s) })}
          onDone={() => save({ step: "roadmap" })}
        />
      )}
      {step === "roadmap" && <RoadmapStep diagnosis={diag?.result ?? null} />}
    </Page>
  );
}
