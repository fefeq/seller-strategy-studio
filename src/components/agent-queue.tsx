// The two places where the agent panel meets the queue (specs/cola-unica D12, CA4, CA13): its own proposals keep
// «Confirmar» in the chat; everything else is only pointed at.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ConvBlocks } from "@/components/conv-blocks";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { queueCount } from "@/lib/decision-queue";
import { supabase } from "@/integrations/supabase/client";
import { chipIntent, replyBlocks } from "@/lib/conversation";

export type ChatAction = { id: string; summary: string; status: string; result?: string };

/** Rows saved before the wording changed still say «gasta ia» (CA10). */
const readable = (summary: string) => summary.replace(/gasta ia\b/g, "gasta saldo de IA");

export function ChatActions({
  actions,
  busy,
  onDecide,
}: {
  actions: ChatAction[];
  busy: boolean;
  onDecide: (action: ChatAction, decision: "confirm" | "cancel") => void;
}) {
  const open = actions.filter((a) => a.status === "pending").map((a) => a.id);
  const { data: statuses } = useQuery({
    queryKey: ["agent-action-status", ...open],
    enabled: open.length > 0,
    refetchOnWindowFocus: "always",
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_pending_actions")
        .select("id,status")
        .in("id", open);
      if (error) throw error;
      return new Map((data ?? []).map((r) => [r.id, r.status]));
    },
  });
  return (
    <>
      {actions.map((a) => {
        const now = statuses?.get(a.id);
        const elsewhere = a.status === "pending" && !!now && now !== "pending";
        return (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-soft"
          >
            <span className="min-w-0 break-words text-sm">{readable(a.summary)}</span>
            {a.status === "pending" && !elsewhere ? (
              <ConvBlocks
                blocks={replyBlocks("", [{ id: a.id, summary: "" }])}
                busy={busy}
                onChip={(v) => {
                  const intent = chipIntent(v);
                  if (intent?.kind === "action") onDecide(a, intent.decision);
                }}
              />
            ) : (
              <span
                className={`shrink-0 text-xs ${a.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}
              >
                {elsewhere
                  ? "Decidido en Sugerencias"
                  : a.status === "confirmed"
                    ? "Hecho"
                    : a.status === "cancelled"
                      ? "Cancelado"
                      : a.result || "Error"}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

export function QueuePointer({ onOpen }: { onOpen?: () => void }) {
  const { data, isError } = useDecisionQueue();
  const n = queueCount(data?.items ?? []);
  const partial = !data || isError || data.failed.length > 0;
  if (!n && !partial)
    return <p className="text-sm text-muted-foreground">No tienes nada pendiente.</p>;
  return (
    <Link
      to="/inbox"
      onClick={onOpen}
      className="inline-block min-h-9 py-2 text-sm font-medium text-accent-text"
    >
      {!n
        ? "Ver pendientes en Sugerencias →"
        : `${partial ? "Al menos " : ""}${n} ${n === 1 ? "pendiente" : "pendientes"} en Sugerencias →`}
    </Link>
  );
}
