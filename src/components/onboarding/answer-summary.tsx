import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconText } from "@/components/icon-text";

/** One answer of «Lo básico»: the question (its label), what the person answered, and how to go back to it. */
export type Answer = { id: string; question: string; answer: string; onChange: () => void };

function ChangeButton({ question, onClick }: { question: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="shrink-0" onClick={onClick}>
      Cambiar<span className="sr-only"> {question}</span>
    </Button>
  );
}

/**
 * DESIGN P20: what is already answered stays under the question as a line ✓ + answer + «Cambiar», which goes back to that
 * question. Quiet on purpose: `ink-mid` rows on the paper, never a second form.
 */
export function AnswerLines({ answers }: { answers: Answer[] }) {
  if (!answers.length) return null;
  return (
    <ul
      aria-label="Lo que ya respondiste"
      className="divide-y divide-hairline border-t border-hairline"
    >
      {answers.map((a) => (
        <li key={a.id} className="flex items-center gap-3 py-2">
          <IconText icon={Check} className="min-w-0 flex-1 text-sm text-ink-mid">
            <span className="sr-only">{a.question}: </span>
            <span className="break-words [overflow-wrap:anywhere]">{a.answer}</span>
          </IconText>
          <ChangeButton question={a.question} onClick={a.onChange} />
        </li>
      ))}
    </ul>
  );
}

/**
 * DESIGN P20 «¿Está bien así?»: every answer in a row (label `section-title`, answer `text-body`, «Cambiar» per row).
 * Never an edit form: «Cambiar» opens that one question.
 */
export function AnswerSummary({ answers }: { answers: Answer[] }) {
  return (
    <dl className="divide-y divide-hairline rounded-2xl border border-hairline bg-card shadow-soft">
      {answers.map((a) => (
        <div key={a.id} className="flex items-start gap-3 px-4 py-4 md:px-5">
          <div className="min-w-0 flex-1">
            <dt className="section-title">{a.question}</dt>
            <dd className="mt-1 text-body break-words [overflow-wrap:anywhere]">
              {a.answer || <span className="text-ink-faint">Sin respuesta</span>}
            </dd>
          </div>
          <ChangeButton question={a.question} onClick={a.onChange} />
        </div>
      ))}
    </dl>
  );
}
