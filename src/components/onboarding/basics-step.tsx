import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, FileText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { IconText } from "@/components/icon-text";
import { prefillBasics } from "@/lib/onboarding.functions";
import { errorText } from "@/lib/errors";
import {
  ANSWER_MAX,
  basicsComplete,
  CORE_QUESTIONS,
  MATURITIES,
  MATURITY_QUESTION,
  maturityView,
  mergePrefill,
  type Basics,
  type Maturity,
} from "@/lib/onboarding-basics";

/**
 * «Lo básico» (onboarding-v3 D2–D3): the maturity and the three core questions, always first. With the web (and an AI key)
 * the answers come prefilled to confirm or correct; without them the person writes them and goes on.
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
  /** Whether the company can use AI now (its own key, D5); when not, the reason shown next to the prefill. */
  ai: { ok: boolean; reason: string | null };
  onSave: (b: Basics) => Promise<boolean>;
  onNext: (b: Basics) => void;
  onDocsFirst: (b: Basics) => void;
}) {
  const prefill = useServerFn(prefillBasics);
  const [b, setB] = useState<Basics>(initial);
  const [url, setUrl] = useState(website);
  const [material, setMaterial] = useState("");
  const [busy, setBusy] = useState(false);
  const tried = useRef(false);
  const view = maturityView(b.maturity);

  async function runPrefill(from: { url: string; text: string }, quiet = false) {
    if (!ai.ok) return;
    setBusy(true);
    try {
      const p = await prefill({ data: from });
      setB((cur) => {
        const next = mergePrefill(cur, p);
        void onSave(next);
        return next;
      });
      if (!quiet) toast.success("Respuestas precargadas: revísalas y corrige lo que haga falta.");
    } catch (e) {
      if (!quiet) toast.error(errorText(e));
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
    // Only on the first render with a web: later prefills are the person's click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai.ok, website]);

  const set = (patch: Partial<Basics>) => setB((cur) => ({ ...cur, ...patch, prefilled: false }));
  const complete = basicsComplete(b);

  return (
    <div className="space-y-10">
      <fieldset>
        <legend className="font-display text-2xl">{MATURITY_QUESTION}</legend>
        <p className="mt-1 text-sm text-ink-mid">
          Solo cambia cómo te lo explicamos y qué te pedimos. Lo que apruebes se guarda igual.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {MATURITIES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={b.maturity === m.id}
              onClick={() => {
                const next = { ...b, maturity: m.id as Maturity };
                setB(next);
                void onSave(next);
              }}
              className={`border-t-2 pt-3 text-left ${b.maturity === m.id ? "border-ink" : "border-hairline"} hover:border-ink`}
            >
              <span className="block font-display text-xl">{m.label}</span>
              <span className="mt-1 block text-sm text-ink-mid">{m.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {view.docsFirst && (
        <section className="border border-hairline p-4" aria-label="Tu material primero">
          <p className="font-semibold">Ya tienes material: empieza por ahí</p>
          <p className="mt-1 text-sm text-ink-mid">
            Pega aquí tu pitch, tu ICP o tus precios y Nokko precarga las tres respuestas. Los
            archivos (PDF, deck) los subes en «Tus fuentes».
          </p>
          <Textarea
            className="mt-3"
            rows={5}
            maxLength={40_000}
            aria-label="Tu material"
            placeholder="Pitch, ICP, planes y precios…"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy || !ai.ok || !material.trim()}
              onClick={() => void runPrefill({ url: "", text: material })}
            >
              <IconText icon={Sparkles}>Precargar desde mi material</IconText>
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => onDocsFirst(b)}>
              <IconText icon={FileText}>Subir mis archivos primero</IconText>
            </Button>
          </div>
        </section>
      )}

      <div className="space-y-8">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-0 flex-1 text-sm">
            <span className="text-xs font-medium text-ink-mid">Web de tu empresa (opcional)</span>
            <Input
              className="mt-2 max-w-md"
              placeholder="tuempresa.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <Button
            variant="outline"
            disabled={busy || !ai.ok || !url.trim()}
            onClick={() => void runPrefill({ url, text: "" })}
          >
            <IconText icon={Sparkles}>{busy ? "Leyendo tu web…" : "Precargar con IA"}</IconText>
          </Button>
        </div>
        {!ai.ok && ai.reason && <p className="text-xs text-ink-mid">{ai.reason}</p>}
        {b.prefilled && (
          <p className="text-sm text-ink-mid" role="status">
            Precargadas por la IA a partir de tu web o tu material. Confírmalas o corrígelas.
          </p>
        )}

        {CORE_QUESTIONS.map((q, i) => (
          <div key={q.key}>
            <label htmlFor={`basics-${q.key}`} className="font-display text-xl">
              {i + 1}. {q.prompt}
            </label>
            {view.explain && <p className="mt-1 text-sm text-ink-mid">{q.explain}</p>}
            <Textarea
              id={`basics-${q.key}`}
              className="mt-2"
              rows={2}
              maxLength={ANSWER_MAX}
              placeholder={`Ejemplo: ${q.example}`}
              value={b[q.key]}
              onChange={(e) => set({ [q.key]: e.target.value })}
              onBlur={() => void onSave(b)}
            />
            {view.explain && <p className="mt-1 text-xs text-ink-faint">Ejemplo: {q.example}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-hairline pt-6">
        <Button disabled={!complete || busy} onClick={() => onNext(b)}>
          <IconText icon={ArrowRight}>Continuar</IconText>
        </Button>
        {!complete && (
          <p className="text-xs text-ink-faint">
            Contesta las tres preguntas para seguir: con una frase basta.
          </p>
        )}
      </div>
    </div>
  );
}
