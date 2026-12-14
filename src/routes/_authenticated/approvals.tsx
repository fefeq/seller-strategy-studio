import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { canDecideApprovals } from "@/lib/roles";
import { Page, Empty } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorText } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/approvals")({
  head: () => ({
    meta: [
      { title: "Aprobaciones — Nokko" },
      {
        name: "description",
        content: "Cambios importantes con evidencia: propuestas e historial.",
      },
      { property: "og:title", content: "Aprobaciones — Nokko" },
      {
        property: "og:description",
        content: "Cambios importantes con evidencia: propuestas e historial.",
      },
    ],
  }),
  component: Approvals,
});

const KIND: Record<string, string> = {
  stage_change: "Cambio de etapa",
  discount: "Descuento",
  merge: "Fusión de duplicados",
  other: "Otro",
};

function Approvals() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const can = canDecideApprovals(me?.roles ?? []);
  const { data = [] } = useQuery({
    queryKey: ["approvals"],
    queryFn: async () =>
      (await supabase.from("approvals").select("*").order("created_at", { ascending: false }))
        .data ?? [],
  });
  const [title, setTitle] = useState("");
  const [ev, setEv] = useState("");

  async function propose() {
    const { error } = await supabase
      .from("approvals")
      .insert({ kind: "other", title, evidence: ev });
    if (error) return toast.error(errorText(error));
    setTitle("");
    setEv("");
    qc.invalidateQueries({ queryKey: ["approvals"] });
    qc.invalidateQueries({ queryKey: ["suggestions"] });
  }
  const pending = data.filter((a) => a.status === "pending");
  const done = data.filter((a) => a.status !== "pending");

  return (
    <Page eyebrow="Humano en el bucle" title="Aprobaciones">
      {!can && (
        <p className="mb-4 text-sm text-muted-foreground">
          Puedes proponer cambios. Solo Owner, Sales Leader o Deal Desk pueden aplicarlos, desde
          Sugerencias.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-3">
          {pending.length === 0 && <Empty>Nada pendiente.</Empty>}
          {can && pending.length > 0 && (
            <Link to="/inbox" className="inline-block min-h-9 py-2 text-sm text-accent-text">
              Se deciden en Sugerencias →
            </Link>
          )}
          {pending.map((a) => (
            <div key={a.id} className="rounded-2xl border bg-card p-4 shadow-soft">
              <p className="eyebrow">{KIND[a.kind] ?? a.kind}</p>
              <p className="mt-1 break-words font-medium">{a.title}</p>
              {a.evidence && (
                <pre className="mt-2 whitespace-pre-wrap rounded bg-muted p-2 font-mono text-xs [overflow-wrap:anywhere]">
                  {a.evidence}
                </pre>
              )}
            </div>
          ))}
          {done.length > 0 && <p className="eyebrow pt-6">Historial</p>}
          {done.map((a) => (
            <div
              key={a.id}
              className="flex justify-between gap-3 rounded-md border p-3 text-sm opacity-70"
            >
              <span className="min-w-0 break-words">{a.title}</span>
              <span className="shrink-0 font-mono text-xs">
                {a.status === "applied" ? "Aplicado" : "Omitido"}
              </span>
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-2xl border bg-card p-5 shadow-soft">
          <h3 className="text-2xl">Proponer cambio</h3>
          <Input
            placeholder="Qué quieres cambiar"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            placeholder="Evidencia"
            rows={5}
            value={ev}
            onChange={(e) => setEv(e.target.value)}
          />
          <Button disabled={!title} onClick={propose}>
            Enviar
          </Button>
        </div>
      </div>
    </Page>
  );
}
