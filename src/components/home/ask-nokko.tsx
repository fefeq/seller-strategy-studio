// specs/ui-amigable capa 3 (CA3, E5; DESIGN §7 AskNokko, P13): the field under «¿Qué movemos hoy?». ↵ opens the agent
// panel with the question already sent, in a fresh conversation (no chat of its own, no change of route); ⇧↵ adds a
// line; empty = Enviar off. The field empties on sending, so a reload or going back never sends it again (E-3.9). With
// the AI paused by its cap the field is off and says what to do (FL-84 for the Owner, FL-85 for the rest); the cards
// of Inicio keep working because they never use AI.
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAgent } from "@/components/agent";
import { ASK_OWNER } from "@/lib/budget-copy";

export function AskNokko({
  paused,
  owner,
  excluded,
  resumes,
}: {
  paused: boolean;
  /** V8: «Se reanuda el 1 de <mes>.», only when the cap is monthly and exists (aiResumeLine); otherwise nothing. */
  resumes?: string | null;
  /** Only the Owner changes the cap (FL-84); everyone else is told whom to ask (FL-85). */
  owner: boolean;
  /** V2 trust line: excluded domains, only when a real list is behind the number (the demo today). */
  excluded?: number | null;
}) {
  const { open } = useAgent();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const question = text.trim();
  const canSend = !paused && question.length > 0;

  // Focus on entering only on desktop: on a phone it would open the keyboard over the cards.
  useEffect(() => {
    if (paused) return;
    if (window.matchMedia?.("(min-width: 768px)").matches) ref.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function send() {
    if (!canSend) return;
    open({ prompt: question, fresh: true });
    setText("");
  }
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  }
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send();
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 md:mt-8">
      <div
        className={`rounded-xl border border-hairline-firm bg-card shadow-soft focus-within:border-accent-brand ${paused ? "bg-paper-sunk shadow-none" : ""}`}
      >
        <textarea
          ref={ref}
          aria-label="¿Qué movemos hoy?"
          aria-describedby={hintId}
          rows={2}
          value={text}
          disabled={paused}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            paused
              ? "Nokko no puede responder ahora"
              : "Pregúntale a Nokko por tus cuentas, tus deals o tu día"
          }
          className="block w-full resize-none rounded-xl bg-transparent px-4 pt-3 text-base text-foreground placeholder:text-ink-faint focus:outline-none disabled:cursor-not-allowed disabled:text-ink-faint md:text-sm"
        />
        <div className="flex items-center justify-between gap-3 px-3 pb-3 pl-4">
          <p className="hidden text-meta text-ink-faint md:block">↵ envía · ⇧↵ salto de línea</p>
          <Button type="submit" disabled={!canSend} className="ml-auto">
            Enviar
          </Button>
        </div>
      </div>
      <div id={hintId} className="mt-2 text-xs text-ink-mid">
        {paused ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-state-watch" />
              <span>
                La IA está en pausa: se alcanzó el tope del mes.{resumes ? ` ${resumes}` : ""}
              </span>
            </span>
            {owner ? (
              <Link
                to="/integrations"
                hash="tope-ia"
                className="font-medium text-accent-text underline-offset-4 hover:underline"
              >
                Ver el tope
              </Link>
            ) : (
              <span>{ASK_OWNER}</span>
            )}
          </p>
        ) : (
          // V7: a plain line, no status dot (nothing is «ok» or «watch» about a promise).
          <p className="min-w-0 break-words">
            Nada sale sin tu permiso
            {excluded ? ` · ${excluded} dominios excluidos (clientes e inversores)` : ""}
          </p>
        )}
      </div>
    </form>
  );
}
