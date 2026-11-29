import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Check, Play, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconText } from "@/components/icon-text";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { DEMO_FAST_ONBOARDING, demoAvailable, isDemoMode } from "@/lib/demo-mode";
import {
  buildBrief,
  buildOutput,
  canApprove,
  cleanAnswer,
  nextQuestion,
  pendingQuestions,
  validateEntry,
  type AccountInput,
  type Answers,
  type FastEntry,
  type Label,
} from "@/lib/onboarding-fast";

type Phase = "entry" | "interview" | "output";

const LABEL_CLASS: Record<Label, string> = {
  HECHO: "border-ink text-ink",
  INFERENCIA: "border-ink-mid text-ink-mid",
  SUPUESTO: "border-hairline text-ink-faint",
};

/** Read-only: the company's own accounts under RLS; nothing is written and no paid API is called. */
function useCandidateAccounts(enabled: boolean) {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id;
  return useQuery({
    queryKey: ["onboarding-fast-accounts", orgId],
    enabled: enabled && !!orgId,
    queryFn: async (): Promise<AccountInput[]> => {
      const { data } = await supabase
        .from("accounts")
        .select("name,domain,industry,country,tier,abm_tier,is_target")
        .limit(50);
      return data ?? [];
    },
  });
}

export function FastPath({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("entry");
  const [entry, setEntry] = useState<FastEntry>({ url: "", goal: "" });
  const [answers, setAnswers] = useState<Answers>({});
  const [free, setFree] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const accounts = useCandidateAccounts(phase === "output");
  const demo = demoAvailable() && isDemoMode();

  const start = () => {
    const e = validateEntry(entry);
    setErrors(e);
    if (e.length === 0) setPhase("interview");
  };
  const answer = (value: string) => {
    const v = cleanAnswer(value);
    const q = nextQuestion(entry, answers);
    if (!v || !q) return;
    setAnswers({ ...answers, [q.key]: v });
    setFree("");
  };
  const runDemo = () => {
    const e = { url: DEMO_FAST_ONBOARDING.url, goal: DEMO_FAST_ONBOARDING.goal };
    setEntry(e);
    setAnswers({ ...DEMO_FAST_ONBOARDING.answers });
    setErrors([]);
    setPhase("output");
  };

  const q = nextQuestion(entry, answers);
  const total = pendingQuestions(entry);
  const done = Object.values(answers).filter((v) => cleanAnswer(v ?? "")).length;

  return (
    <section
      aria-label="De cero a acción en 15 minutos"
      className="mb-10 border border-hairline p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="smallcaps text-ink-mid">15 minutos · 3 pasos</p>
          <h2 className="font-display text-2xl">De cero a acción</h2>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Volver al onboarding completo
        </Button>
      </div>

      {phase === "entry" && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-ink-mid">
            Paso 1 de 3 · Cuéntame dónde vendes y qué quieres lograr.
          </p>
          <label className="block text-sm">
            <span className="smallcaps text-ink-mid">Web de tu empresa</span>
            <Input
              className="mt-2 max-w-md"
              placeholder="tuempresa.com"
              value={entry.url}
              onChange={(e) => setEntry({ ...entry, url: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="smallcaps text-ink-mid">Tu meta, con tus palabras</span>
            <Input
              className="mt-2"
              placeholder="conseguir 10 demos con CTOs de fintech en España"
              value={entry.goal}
              onChange={(e) => setEntry({ ...entry, goal: e.target.value })}
            />
          </label>
          {errors.length > 0 && (
            <ul role="alert" className="space-y-1 text-sm text-destructive">
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={start}>
              <IconText icon={ArrowRight}>Continuar</IconText>
            </Button>
            {demo && (
              <Button variant="outline" onClick={runDemo}>
                <IconText icon={Play}>Probar con Demo GTM</IconText>
              </Button>
            )}
          </div>
        </div>
      )}

      {phase === "interview" && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-ink-mid">
            Paso 2 de 3 · {q ? `Pregunta ${done + 1} de ${total}` : "Tu Brief GTM está listo"}
          </p>
          {q ? (
            <div className="space-y-3">
              <p className="font-display text-xl">{q.prompt}</p>
              <div className="flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <Button key={o} size="sm" variant="outline" onClick={() => answer(o)}>
                    {o}
                  </Button>
                ))}
              </div>
              <form
                className="flex max-w-md gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  answer(free);
                }}
              >
                <Input
                  placeholder="Otra respuesta"
                  value={free}
                  onChange={(e) => setFree(e.target.value)}
                />
                <Button type="submit" variant="outline" disabled={!cleanAnswer(free)}>
                  Responder
                </Button>
              </form>
            </div>
          ) : (
            <BriefSummary entry={entry} answers={answers} />
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => setPhase("entry")}>
              Atrás
            </Button>
            <Button disabled={!canApprove(entry, answers)} onClick={() => setPhase("output")}>
              <IconText icon={Check}>Aprobar Brief GTM</IconText>
            </Button>
          </div>
        </div>
      )}

      {phase === "output" && (
        <Output
          entry={entry}
          answers={answers}
          accounts={accounts.data ?? []}
          loading={accounts.isLoading}
          onBack={() => setPhase("interview")}
        />
      )}
    </section>
  );
}

function BriefSummary({ entry, answers }: { entry: FastEntry; answers: Answers }) {
  const b = buildBrief(entry, answers);
  const rows: [string, string | null][] = [
    ["Empresa", b.host],
    ["Meta", b.goal],
    ["Comprador", b.buyer],
    ["Sector", b.industry],
    ["Región", b.region],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="smallcaps text-ink-mid">{k}</dt>
          <dd>{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Output({
  entry,
  answers,
  accounts,
  loading,
  onBack,
}: {
  entry: FastEntry;
  answers: Answers;
  accounts: AccountInput[];
  loading: boolean;
  onBack: () => void;
}) {
  const out = buildOutput(buildBrief(entry, answers), accounts);
  return (
    <div className="mt-5 space-y-8">
      <p className="text-sm text-ink-mid">Paso 3 de 3 · Esto es lo que puedes hacer hoy.</p>
      <div>
        <p className="smallcaps text-ink-mid">Diagnóstico incómodo</p>
        <p className="mt-2 font-display text-xl">{out.diagnosis}</p>
      </div>
      <div>
        <p className="smallcaps text-ink-mid">Tres hipótesis iniciales</p>
        <ul className="mt-2 space-y-3">
          {out.hypotheses.map((h) => (
            <li key={h.label} className="flex gap-3 text-sm">
              <span
                className={`h-fit shrink-0 border px-2 py-0.5 text-xs font-semibold ${LABEL_CLASS[h.label]}`}
              >
                {h.label}
              </span>
              <span>{h.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="smallcaps text-ink-mid">Tus primeras cuentas Tier 1</p>
        <p className="mt-1 inline-flex text-sm text-ink-mid">
          <IconText icon={ShieldCheck}>{out.shield}</IconText>
        </p>
        {loading ? (
          <p className="mt-3 text-sm text-ink-mid">Buscando tus cuentas…</p>
        ) : out.drafts.length === 0 ? (
          <p className="mt-3 text-sm text-ink-mid">
            Aún no tienes cuentas Tier 1. Añade tus cuentas objetivo en Cuentas y vuelve aquí para
            ver tus borradores.
          </p>
        ) : (
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {out.drafts.map((d) => (
              <article key={d.account} className="min-w-0 border border-hairline p-4">
                <p className="font-semibold">{d.account}</p>
                <p className="smallcaps text-ink-mid">Borrador · no enviado</p>
                <p className="mt-2 text-sm font-medium">{d.subject}</p>
                <pre className="mt-1 whitespace-pre-wrap font-sans text-sm text-ink-mid">
                  {d.body}
                </pre>
              </article>
            ))}
          </div>
        )}
      </div>
      <Button variant="ghost" onClick={onBack}>
        Atrás
      </Button>
    </div>
  );
}
