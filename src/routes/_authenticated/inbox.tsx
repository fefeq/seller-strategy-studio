import { createFileRoute } from "@tanstack/react-router";
import { useJob } from "@/components/background";
import { Page } from "@/components/page";
import { PartialErrorStrip, QueueView } from "@/components/queue/queue-view";
import { AppliedChanges } from "@/components/strategy-execute";
import { SuggestionBoard } from "@/components/suggestion-board";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { suggestionsHeadline } from "@/lib/headlines";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useDecisionQueue } from "@/hooks/use-decision-queue";
import { useMe } from "@/hooks/use-me";

export const Route = createFileRoute("/_authenticated/inbox")({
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
  const { data } = useDecisionQueue({ live: true });
  const { data: me } = useMe();
  const qc = useQueryClient();
  const weekly = useJob("weekly_report", {
    onDone: () => qc.invalidateQueries({ queryKey: ["suggestions"] }),
  });
  const canReport = (me?.roles ?? []).some((r) => r === "owner" || r === "sales_leader");
  const allFailed = !!data && data.failed.length >= data.asked.length && data.asked.length > 0;
  return (
    <Page
      eyebrow="Sugerencias"
      title={
        !data || allFailed
          ? "Sugerencias"
          : suggestionsHeadline({
              pending: data.items.length,
              urgent: data.items.filter((i) => i.priority === 1).length,
              partial: data.failed.length > 0,
            })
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
      <Tabs defaultValue="me">
        <TabsList className="mb-6">
          <TabsTrigger value="me">Para mí</TabsTrigger>
          <TabsTrigger value="team">Equipo</TabsTrigger>
        </TabsList>
        <TabsContent value="team">
          <SuggestionBoard />
        </TabsContent>
        <TabsContent value="me">
          <QueueView />
          <AppliedChanges />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
