import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { IconText } from "@/components/icon-text";
import { AnswerLines, AnswerSummary, type Answer } from "@/components/onboarding/answer-summary";
import { StepPiece } from "@/components/onboarding/frame";
import { QuestionStep, type Direction } from "@/components/onboarding/question-step";
import { prefersReducedMotion } from "@/lib/reduced-motion";
import { prefillBasics } from "@/lib/onboarding.functions";
import { errorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  ANSWER_MAX,
  basicsComplete,
  basicsMeta,
  BASICS_VIEWS,
  CORE_QUESTIONS,
  firstUnanswered,
  MATURITIES,
  MATURITY_QUESTION,
  MATURITY_TITLE,
  maturityView,
  mergePrefill,
  previousView,
  type Basics,
  type BasicsView,
  type CoreKey,
  type Maturity,
} from "@/lib/onboarding-basics";

/** DESIGN §9: the chosen card shows its ✓ this long before the next question (none with reduced motion). */
const PICK_MS = 150;

/**
 * «Lo básico» (onboarding-v3 D2–D3, specs/ui-amigable capa 5 · P20): the maturity and the three core questions, one at a
 * time, then «¿Está bien así?». It opens on the first unanswered screen (`firstUnanswered`), so taking it up again needs
 * nothing new. Saved on Continuar and on leaving the field; the step only closes with «Sí, seguir». With the web (and
 * AI) the empty answers arrive prefilled once on entering, and «Leer mi web» reads again on click (S8: no other call).
 */
export function BasicsStep({
  initial,
  website,
  ai,
  onSave,
  onNext,
  onDocsFirst,
}: {
  initial: Basics;
  website: string;
  /** Whether the company can use AI now (its own key, D5); when not, the reason shown next to the reading. */
  ai: { ok: boolean; reason: string | null };
  onSave: (b: Basics) => Promise<boolean>;
  onNext: (b: Basics) => void;
  onDocsFirst: (b: Basics) => void;
}) {
  const prefill = useServerFn(prefillBasics);
  const [b, setB] = useState<Basics>(initial);
  const current = useRef(b);
  current.current = b;
  const [view, setView] = useState<BasicsView>(() => firstUnanswered(initial));
  const [direction, setDirection] = useState<Direction>("none");
  const [moved, setMoved] = useState(false);
  const [picked, setPicked] = useState<Maturity | null>(null);
  const [material, setMaterial] = useState("");
  const [busy, setBusy] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const tried = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mv = maturityView(b.maturity);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  function show(next: BasicsView) {
    setDirection(BASICS_VIEWS.indexOf(next) < BASICS_VIEWS.indexOf(view) ? "back" : "forward");
    setMoved(true);
    setPicked(null);
    setView(next);
  }

  async function runPrefill(from: { url: string; text: string }, quiet = false) {
    if (!ai.ok) return;
    setBusy(true);
    setReadError(null);
    try {
      const p = await prefill({ data: from });
      const next = mergePrefill(current.current, p);
      current.current = next;
      setB(next);
      void onSave(next);
      // E9: a reading the person asked for jumps to «¿Está bien así?» (or to what it could not answer).
      if (!quiet) show(firstUnanswered(next));
    } catch (e) {
      if (!quiet) setReadError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  // CA2: with the company web and AI available, the empty answers arrive prefilled once.
  useEffect(() => {
    if (tried.current || !ai.ok || !website.trim()) return;
    if (CORE_QUESTIONS.some((q) => initial[q.key].trim())) return;
    tried.current = true;
    void runPrefill({ url: website, text: "" }, true);
    // Only on the first render with a web: later readings are the person's click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ok, website]);

  const setAnswer = (key: CoreKey, value: string) =>
    setB((cur) => ({ ...cur, [key]: value, prefilled: false }));

  function pickMaturity(m: Maturity) {
    const next = { ...current.current, maturity: m };
    current.current = next;
    setB(next);
    void onSave(next);
    setPicked(m);
    const go = () => show(firstUnanswered(next));
    if (prefersReducedMotion()) go();
    else timer.current = setTimeout(go, PICK_MS);
  }

  function continueFrom() {
    void onSave(b);
    show(firstUnanswered(b));
  }

  const answers = (except: BasicsView | null): Answer[] => {
    const out: Answer[] = [];
    const maturity = MATURITIES.find((m) => m.id === b.maturity);
    if (maturity && except !== "maturity")
      out.push({
        id: "maturity",
        question: MATURITY_TITLE,
        answer: maturity.label,
        onChange: () => show("maturity"),
      });
    for (const q of CORE_QUESTIONS)
      if (q.key !== except && b[q.key].trim().length >= 3)
        out.push({
          id: q.key,
          question: q.prompt,
          answer: b[q.key].trim(),
          onChange: () => show(q.key),
        });
    return out;
  };

  const back = previousView(view);
  const common = {
    direction,
    focusTitle: moved,
    onBack: back ? () => show(back) : undefined,
  };

  let body;
  if (view === "maturity") {
    body = (
      <QuestionStep
        {...common}
        onBack={undefined}
        title={MATURITY_TITLE}
        lede={`${MATURITY_QUESTION} Solo cambia cómo te lo explicamos y qué te pedimos.`}
        after={<AnswerLines answers={answers("maturity")} />}
      >
        <div role="group" aria-labelledby="question-title" className="grid gap-3">
          {MATURITIES.map((m) => {
            const on = (picked ?? b.maturity) === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={on}
                onClick={() => pickMaturity(m.id)}
                className={cn(
                  "flex min-h-11 items-start gap-3 rounded-2xl border bg-card p-4 text-left shadow-soft transition-colors md:p-5",
                  on
                    ? "border-accent-brand bg-accent-brand-soft"
                    : "border-hairline hover:bg-paper-edge",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block section-title">
                    {on ? <IconText icon={Check}>{m.label}</IconText> : m.label}
                  </span>
                  <span className="mt-1 block text-sm text-ink-mid">{m.hint}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 size-5 shrink-0 rounded-full border",
                    on ? "border-[6px] border-accent-brand bg-card" : "border-hairline-firm",
                  )}
                />
              </button>
            );
          })}
        </div>
      </QuestionStep>
    );
  } else if (view === "summary") {
    body = (
      <QuestionStep
        {...common}
        title="¿Está bien así?"
        lede={
          b.prefilled
            ? "Las leímos de tu web o tu material. Cambia lo que no esté bien."
            : "Revisa tus respuestas. Puedes cambiar cualquiera."
        }
        onContinue={() => onNext(b)}
        continueLabel="Sí, seguir"
        continueDisabled={!basicsComplete(b) || busy}
      >
        <AnswerSummary
          answers={CORE_QUESTIONS.map((q) => ({
            id: q.key,
            question: q.prompt,
            answer: b[q.key].trim(),
            onChange: () => show(q.key),
          }))}
        />
      </QuestionStep>
    );
  } else {
    const q = CORE_QUESTIONS.find((c) => c.key === view)!;
    const ok = b[q.key].trim().length >= 3;
    body = (
      <QuestionStep
        key={q.key}
        {...common}
        title={q.prompt}
        lede="Con una frase basta."
        onContinue={continueFrom}
        continueDisabled={!ok || busy}
        after={
          <div className="space-y-6">
            <AnswerLines answers={answers(q.key)} />
            <ReadCard
              website={website}
              docsFirst={mv.docsFirst}
              ai={ai}
              busy={busy}
              error={readError}
              material={material}
              onMaterial={setMaterial}
              onReadWeb={() => void runPrefill({ url: website, text: "" })}
              onReadMaterial={() => void runPrefill({ url: "", text: material })}
              onDocsFirst={() => onDocsFirst(b)}
            />
          </div>
        }
      >
        <div>
          {mv.explain && <p className="mb-2 text-sm text-ink-mid">{q.explain}</p>}
          <Textarea
            id={`basics-${q.key}`}
            aria-labelledby="question-title"
            rows={3}
            maxLength={ANSWER_MAX}
            placeholder={`Ejemplo: ${q.example}`}
            value={b[q.key]}
            onChange={(e) => setAnswer(q.key, e.target.value)}
            onBlur={() => void onSave(b)}
          />
          {mv.explain && <p className="mt-2 text-xs text-ink-faint">Ejemplo: {q.example}</p>}
        </div>
      </QuestionStep>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-meta">{basicsMeta(view)}</p>
      <StepPiece />
      <div key={view}>{body}</div>
      <p className="text-meta">Se guarda solo. Puedes seguir después.</p>
    </div>
  );
}

/**
 * The reading card under each question (diseno.md capa 5, `area-1-soft` radius 20): «Leer mi web» with the company web,
 * and for «Documentado» their material first plus «Subir mis archivos» (FL-33). Without a web and without material to
 * offer there is no card: the person answers by hand.
 */
function ReadCard({
  website,
  docsFirst,
  ai,
  busy,
  error,
  material,
  onMaterial,
  onReadWeb,
  onReadMaterial,
  onDocsFirst,
}: {
  website: string;
  docsFirst: boolean;
  ai: { ok: boolean; reason: string | null };
  busy: boolean;
  error: string | null;
  material: string;
  onMaterial: (v: string) => void;
  onReadWeb: () => void;
  onReadMaterial: () => void;
  onDocsFirst: () => void;
}) {
  const web = website
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
  if (!web && !docsFirst) return null;
  return (
    <div className="space-y-5 rounded-2xl bg-area-1-soft p-4 md:p-5">
      {web && (
        <section aria-label="Leer mi web" className="space-y-3">
          <div>
            <p className="section-title">¿Prefieres que Nokko lo lea?</p>
            <p className="mt-1 text-sm text-ink-mid">
              Lee <span className="font-medium text-ink">{web}</span> y te propone las tres
              respuestas. Tú las revisas antes de seguir.
            </p>
          </div>
          <Button variant="outline" disabled={busy || !ai.ok} onClick={onReadWeb}>
            <IconText icon={Sparkles}>
              {busy ? "Leyendo tu web…" : error ? "Reintentar" : "Leer mi web"}
            </IconText>
          </Button>
        </section>
      )}
      {docsFirst && (
        <section aria-label="Tu material primero" className="space-y-3">
          <div>
            <p className="section-title">Ya tienes material: empieza por ahí</p>
            <p className="mt-1 text-sm text-ink-mid">
              Pega tu pitch, tu ICP o tus precios y Nokko propone las tres respuestas. Los archivos
              (PDF, deck) los subes en «Tus fuentes».
            </p>
          </div>
          <Textarea
            rows={4}
            maxLength={40_000}
            aria-label="Tu material"
            placeholder="Pitch, ICP, planes y precios…"
            value={material}
            onChange={(e) => onMaterial(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy || !ai.ok || !material.trim()}
              onClick={onReadMaterial}
            >
              <IconText icon={Sparkles}>Leer mi material</IconText>
            </Button>
            <Button variant="ghost" disabled={busy} onClick={onDocsFirst}>
              <IconText icon={FileText}>Subir mis archivos</IconText>
            </Button>
          </div>
        </section>
      )}
      {!ai.ok && ai.reason && <p className="text-xs text-ink-mid">{ai.reason}</p>}
      {error && (
        <p role="alert" className="text-sm text-state-alarm">
          {error}
        </p>
      )}
    </div>
  );
}
