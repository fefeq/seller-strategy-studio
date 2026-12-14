import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { IconText } from "@/components/icon-text";
import { AnswerLines, AnswerSummary, type Answer } from "@/components/onboarding/answer-summary";
import { StepPiece } from "@/components/onboarding/frame";
import { QuestionStep, type Direction } from "@/components/onboarding/question-step";
import { useBasicsView } from "@/components/onboarding/use-basics-view";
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
  summaryLede,
  viewAllowed,
  webDomain,
  type Basics,
  type BasicsView,
  type CoreKey,
  type Maturity,
} from "@/lib/onboarding-basics";

/** DESIGN §9: the chosen card shows its ✓ this long before the next question (none with reduced motion). */
const PICK_MS = 150;
/** R1: what is written saves itself this long after the last keystroke (F5 or closing the tab loses at most this). */
export const SAVE_MS = 800;

/**
 * «Lo básico» (onboarding-v3 D2–D3, specs/ui-amigable capa 5 · P20): the maturity and the three core questions, one at a
 * time, then «¿Está bien así?». The screen is in the URL (R6, `?q=`), so back and forward move between questions; without
 * a valid one it opens on the first unanswered screen. Answers save themselves while typing (R1), on leaving the field
 * and on Continuar, one save at a time and the last one wins (R4); the step only closes with «Sí, seguir». With the web
 * (and AI) the empty answers arrive prefilled once per company on entering (R2, marked in `basics.autoRead`), and «Leer
 * mi web» reads again on click (S8: no other call). Without a company web the card asks for one (D18).
 */
export function BasicsStep({
  initial,
  website,
  ai,
  onSave,
  onSaveWebsite,
  onNext,
  onDocsFirst,
}: {
  initial: Basics;
  website: string;
  /** Whether the company can use AI now (its own key, D5); when not, the reason shown next to the reading. */
  ai: { ok: boolean; reason: string | null };
  onSave: (b: Basics) => Promise<boolean>;
  /** D18: saves the web written in the card as the company's (only offered to whom may change the company). */
  onSaveWebsite?: (url: string) => Promise<boolean>;
  onNext: (b: Basics) => void;
  onDocsFirst: (b: Basics) => void;
}) {
  const prefill = useServerFn(prefillBasics);
  const [b, setB] = useState<Basics>(initial);
  const current = useRef(b);
  current.current = b;
  const [param, setParam] = useBasicsView();
  const [landing] = useState<BasicsView>(() => firstUnanswered(initial));
  const view: BasicsView = param && viewAllowed(param, b) ? param : landing;
  const [last, setLast] = useState<BasicsView>(view);
  const [direction, setDirection] = useState<Direction>("none");
  const [moved, setMoved] = useState(false);
  const [picked, setPicked] = useState<Maturity | null>(null);
  const [material, setMaterial] = useState("");
  const [typedWeb, setTypedWeb] = useState("");
  const [busy, setBusy] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const tried = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queue = useRef<{ running: boolean; next: Basics | null }>({ running: false, next: null });
  const mv = maturityView(b.maturity);

  // A new screen (a click here, or the browser's back and forward): direction of the motion and focus on its h1.
  if (last !== view) {
    setLast(view);
    setDirection(BASICS_VIEWS.indexOf(view) < BASICS_VIEWS.indexOf(last) ? "back" : "forward");
    setMoved(true);
    setPicked(null);
  }

  /** R4: one save at a time; while one is out only the newest waits, older ones are dropped (the last one wins). */
  async function persist(next: Basics) {
    const q = queue.current;
    q.next = next;
    if (q.running) return;
    q.running = true;
    try {
      while (q.next) {
        const one = q.next;
        q.next = null;
        await onSave(one).catch(() => false);
      }
    } finally {
      q.running = false;
    }
  }

  /** Saves what is written now, dropping a pending keystroke timer (blur, Continuar, leaving the page). */
  function flush() {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = null;
    void persist(current.current);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      // R1: leaving with a keystroke pending (Seguir después, another step) still saves it.
      if (debounce.current) flush();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const show = (next: BasicsView) => setParam(next);

  function update(next: Basics) {
    current.current = next;
    setB(next);
  }

  async function runPrefill(from: { url: string; text: string }, quiet = false) {
    if (!ai.ok) return;
    setBusy(true);
    setReadError(null);
    try {
      const p = await prefill({ data: from });
      const next = mergePrefill(current.current, p, from.url ? webDomain(from.url) : "material");
      update(next);
      void persist(next);
      // E9: a reading the person asked for jumps to «¿Está bien así?» (or to what it could not answer).
      if (!quiet) show(firstUnanswered(next));
    } catch (e) {
      // R2: never silent, also on entering: the card says why and offers Reintentar.
      setReadError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  // CA2 + R2: with the company web and AI available, the empty answers arrive prefilled once per company. The attempt is
  // marked in the saved answers before asking, so remounting «Lo básico» (another step and back, a reload) asks no more.
  useEffect(() => {
    if (tried.current || initial.autoRead || !ai.ok || !website.trim()) return;
    if (CORE_QUESTIONS.some((q) => initial[q.key].trim())) return;
    tried.current = true;
    const marked = { ...current.current, autoRead: true };
    update(marked);
    void persist(marked);
    void runPrefill({ url: website, text: "" }, true);
    // Only on the first render with a web: later readings are the person's click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ok, website]);

  function setAnswer(key: CoreKey, value: string) {
    update({ ...current.current, [key]: value, prefilled: false });
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      debounce.current = null;
      void persist(current.current);
    }, SAVE_MS);
  }

  function pickMaturity(m: Maturity) {
    const next = { ...current.current, maturity: m };
    update(next);
    void persist(next);
    setPicked(m);
    // R3: a second tap replaces the first timer, and where to go is decided when it fires (a reading may land meanwhile).
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const go = () => {
      timer.current = null;
      show(firstUnanswered(current.current));
    };
    if (prefersReducedMotion()) go();
    else timer.current = setTimeout(go, PICK_MS);
  }

  function continueFrom() {
    flush();
    show(firstUnanswered(current.current));
  }

  async function readWeb() {
    const typed = typedWeb.trim();
    const url = website.trim() || typed;
    if (!url) return;
    // D18: the web written here becomes the company's for whom may change it; for the rest it only feeds this reading.
    if (!website.trim() && onSaveWebsite) await onSaveWebsite(typed);
    await runPrefill({ url, text: "" });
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
        lede={summaryLede(b)}
        onContinue={() => {
          flush();
          setParam(null, { replace: true });
          onNext(current.current);
        }}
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
            {/* V4 + R5: the reading card only while an answer is missing. */}
            {!basicsComplete(b) && (
              <ReadCard
                website={website}
                typedWeb={typedWeb}
                onTypedWeb={setTypedWeb}
                docsFirst={mv.docsFirst}
                ai={ai}
                busy={busy}
                error={readError}
                material={material}
                onMaterial={setMaterial}
                onReadWeb={() => void readWeb()}
                onReadMaterial={() => void runPrefill({ url: "", text: material })}
                onDocsFirst={() => onDocsFirst(current.current)}
              />
            )}
            <AnswerLines answers={answers(q.key)} />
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
            onBlur={flush}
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
 * The reading card under the buttons (diseno.md capa 5 · V4, `area-1-soft` radius 20): «¿Prefieres que Nokko lo lea?»
 * with the company web, or a field to write it when there is none (D18); for «Documentado» their material first plus
 * «Subir mis archivos» (FL-33). Without AI and without material to offer there is no card: the person answers by hand.
 */
function ReadCard({
  website,
  typedWeb,
  onTypedWeb,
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
  typedWeb: string;
  onTypedWeb: (v: string) => void;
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
  const web = webDomain(website);
  if (!web && !ai.ok && !docsFirst) return null;
  const readLabel = busy ? "Leyendo tu web…" : error ? "Reintentar" : "Leer mi web";
  return (
    <div className="space-y-5 rounded-2xl bg-area-1-soft p-4 md:p-5">
      <section aria-label="Leer mi web" className="space-y-3">
        <div>
          <p className="section-title">¿Prefieres que Nokko lo lea?</p>
          <p className="mt-1 text-sm text-ink-mid">
            {web ? (
              <>
                Lee <span className="font-medium text-ink">{web}</span> y te propone las tres
                respuestas. Tú las revisas antes de seguir.
              </>
            ) : (
              "Escribe la web de tu empresa: Nokko la lee y te propone las tres respuestas. Tú las revisas antes de seguir."
            )}
          </p>
        </div>
        {web ? (
          <Button variant="outline" disabled={busy || !ai.ok} onClick={onReadWeb}>
            <IconText icon={Sparkles}>{readLabel}</IconText>
          </Button>
        ) : (
          <div className="flex flex-col gap-2 md:flex-row md:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="basics-web" className="text-xs font-medium text-ink-mid">
                Web de tu empresa (opcional)
              </label>
              <Input
                id="basics-web"
                type="url"
                inputMode="url"
                autoComplete="url"
                className="mt-1 rounded-2xl"
                placeholder="tuempresa.com"
                value={typedWeb}
                onChange={(e) => onTypedWeb(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              disabled={busy || !ai.ok || !typedWeb.trim()}
              onClick={onReadWeb}
            >
              <IconText icon={Sparkles}>{readLabel}</IconText>
            </Button>
          </div>
        )}
      </section>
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
