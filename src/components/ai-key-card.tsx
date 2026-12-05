// onboarding-v3 D5: the company's own OpenRouter key, in the onboarding (before the reading) and in Conexiones. Every
// member sees the state; only the Owner pastes, changes or deletes the key. The key is sent once to the server, which
// checks it, seals it and never returns it: this card only ever shows the state.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconText } from "@/components/icon-text";
import { askConfirm } from "@/components/confirm-dialog";
import { errorText } from "@/lib/errors";
import { AI_KEY_STEP, aiReadiness, OPENROUTER_KEYS_URL } from "@/lib/ai-key";
import { deleteAiKeyFn, saveAiKeyFn } from "@/lib/ai-key.functions";

export type AiKeyState = { configured: boolean; status: string | null; checkedAt: string | null };

/** Narrow cast: org_ai_key_status (migration 0112) is not in the generated types until Lovable regenerates them. */
type StatusRpc = {
  rpc(
    f: "org_ai_key_status",
    a: { _org: string },
  ): PromiseLike<{ data: { status: string; checked_at: string }[] | null; error: unknown }>;
};

/** The company's key state (never the key). Before migration 0112 is applied it reads as «no key». */
export function useAiKey() {
  const { data: me } = useMe();
  const orgId = me?.currentOrg?.org_id ?? null;
  return useQuery({
    queryKey: ["ai-key", orgId],
    enabled: !!orgId,
    queryFn: async (): Promise<AiKeyState> => {
      const { data } = await (supabase as unknown as StatusRpc).rpc("org_ai_key_status", {
        _org: orgId!,
      });
      const row = data?.[0];
      return row
        ? { configured: true, status: row.status, checkedAt: row.checked_at }
        : { configured: false, status: null, checkedAt: null };
    },
  });
}

const STATE_LABEL: Record<string, string> = {
  ok: "Conectada",
  invalid: "Clave no válida",
  no_credit: "Sin saldo",
};

export function AiKeyCard({ variant }: { variant: "onboarding" | "connections" }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const isOwner = !!me?.roles.includes("owner");
  const { data: state, isLoading } = useAiKey();
  const save = useServerFn(saveAiKeyFn);
  const remove = useServerFn(deleteAiKeyFn);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = aiReadiness(state);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["ai-key"] });
    void qc.invalidateQueries({ queryKey: ["connections-status"] });
  };

  async function onSave() {
    setBusy(true);
    try {
      await save({ data: { key } });
      setKey("");
      toast.success("Clave guardada y comprobada. La IA de tu empresa ya funciona.");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }

  async function onDelete() {
    const ok = await askConfirm("¿Borrar la clave de IA de tu empresa?", {
      body: "Nokko deja de usar IA para tu empresa (lecturas, agente, borradores) hasta que cargues otra.",
      confirmLabel: "Borrar clave",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await remove();
      toast.success("Clave borrada.");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }

  const badge = !state?.configured
    ? "bg-muted text-muted-foreground"
    : ready.ok
      ? "bg-success/15 text-success"
      : "bg-destructive/15 text-destructive";

  return (
    <section
      aria-label={AI_KEY_STEP.title}
      className="rounded-lg border bg-card p-4"
      data-variant={variant}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-medium">
          {variant === "onboarding" ? AI_KEY_STEP.title : "IA (OpenRouter)"}
        </span>
        <span className={`shrink-0 rounded px-1.5 font-mono text-xs uppercase ${badge}`}>
          {isLoading
            ? "…"
            : state?.configured
              ? (STATE_LABEL[state.status ?? ""] ?? "Conectada")
              : "Sin conectar"}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">{AI_KEY_STEP.what}</p>
      {variant === "onboarding" && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{AI_KEY_STEP.where}</li>
          <li>{AI_KEY_STEP.cost}</li>
          <li>{AI_KEY_STEP.safe}</li>
        </ul>
      )}
      {!ready.ok && state?.configured && (
        <p className="mt-2 text-sm text-destructive">{ready.reason}</p>
      )}
      {isOwner ? (
        <div className="mt-3 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              aria-label="Clave de OpenRouter"
              placeholder="sk-or-v1-…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              disabled={busy}
            />
            <Button disabled={busy || !key.trim()} onClick={() => void onSave()}>
              {state?.configured ? "Cambiar clave" : "Guardar clave"}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <a href={OPENROUTER_KEYS_URL} target="_blank" rel="noreferrer">
                Crear clave en OpenRouter
              </a>
            </Button>
            {state?.configured && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onDelete()}>
                <IconText icon={Trash2}>Borrar clave</IconText>
              </Button>
            )}
          </div>
          {variant === "connections" && (
            <p className="text-xs text-muted-foreground">{AI_KEY_STEP.safe}</p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          {state?.configured && ready.ok
            ? "Tu empresa ya tiene su clave. " + AI_KEY_STEP.owner
            : "Pídele al Owner de tu empresa que cargue la clave. " + AI_KEY_STEP.owner}
        </p>
      )}
    </section>
  );
}
