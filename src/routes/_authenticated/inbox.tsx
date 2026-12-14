import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useJob } from "@/components/background";
import { Page } from "@/components/page";
import { PartialErrorStrip, QueueView } from "@/components/queue/queue-view";
import { AppliedChanges } from "@/components/strategy-execute";
import { SuggestionBoard } from "@/components/suggestion-board";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { suggestionsHeadline } from "@/lib/headlines";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { queueCount } from "@/lib/decision-queue";
import { useMe } from "@/hooks/use-me";
import { storageGet, storageSet } from "@/lib/safe-storage";

/** P19: the view of this screen is remembered on the device. */
const VIEW_KEY = "nokko-view-inbox";

export const Route = createFileRoute("/_authenticated/inbox")({
  // specs/bucle-visible D15 (4): /inbox?item=<key> opens that item (Inicio, mail, Telegram). Unknown keys show the queue.
  // specs/sugerencias-contexto CA2: «?vista=decididas».
  validateSearch: (s: Record<string, unknown>): { item?: string; vista?: "decididas" } => ({
    ...(typeof s.item === "string" && s.item.length <= 80 ? { item: s.item } : {}),
    ...(s.vista === "decididas" ? { vista: "decididas" as const } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Sugerencias — Nokko" },
      {
        name: "description",
        content:
          "Riesgos y próximos pasos que el motor proactivo ha detectado, listos para aprobar.",
      },
      { property: "og:title", content: "Sugerencias — Nokko" },
      {
        property: "og:description",
        content: "Riesgos y próximos pasos detectados, listos para aprobar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inbox,
});

function Inbox() {
  const { item, vista } = Route.useSearch();
  const navigate = Route.useNavigate();
  // A deep link to an item always shows what waits, whatever was remembered.
  useEffect(() => {
    if (!vista && !item && storageGet("local", VIEW_KEY) === "decididas")
      void navigate({ search: { vista: "decididas" }, replace: true });
    // Only on arrival: afterwards the pills decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [who, setWho] = useState<"me" | "team">("me");
  const { data, isError } = useDecisionQueue({ live: true });
  const { data: me } = useMe();
  const qc = useQueryClient();
  const weekly = useJob("weekly_report", {
    onDone: () => qc.invalidateQueries({ queryKey: ["suggestions"] }),
  });
  const canReport = (me?.roles ?? []).some((r) => r === "owner" || r === "sales_leader");
  return (
    <Page
      title="Tus sugerencias"
      // P1: the conclusion goes below. With nothing pending the empty state says «Estás al día» (D17 V2).
      lede={
        data && queueCount(data.items) > 0
          ? suggestionsHeadline({
              pending: queueCount(data.items),
              urgent: data.items.filter((i) => i.priority === 1).length,
              partial: isError || data.failed.length > 0,
            })
          : undefined
      }
      actions={
        canReport ? (
          <Button variant="outline" disabled={weekly.running} onClick={() => weekly.start({})}>
            {weekly.running ? "Preparando en segundo plano…" : "Informe de la semana ahora"}
          </Button>
        ) : undefined
      }
    >
      <PartialErrorStrip />
      {/* Two filter pills like Cuentas (X9). «multiple» gives each one aria-pressed; only one is ever on. */}
      <ToggleGroup
        type="multiple"
        variant="outline"
        role="group"
        aria-label="Sugerencias de"
        className="mb-6 justify-start"
        value={[who]}
        onValueChange={(v) => {
          const next = v.find((x) => x !== who);
          if (next === "me" || next === "team") setWho(next);
        }}
      >
        <ToggleGroupItem value="me">Para mí</ToggleGroupItem>
        <ToggleGroupItem value="team">Equipo</ToggleGroupItem>
      </ToggleGroup>
      {who === "team" ? (
        <SuggestionBoard />
      ) : (
        <>
          <QueueView
            initialKey={item}
            view={vista === "decididas" ? "decided" : "pending"}
            onView={(v) => {
              storageSet("local", VIEW_KEY, v === "decided" ? "decididas" : "pendientes");
              void navigate({ search: v === "decided" ? { vista: "decididas" } : {} });
            }}
          />
          <AppliedChanges />
        </>
      )}
    </Page>
  );
}
