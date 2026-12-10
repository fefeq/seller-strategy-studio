// P-019: Oportunidad creates a deal and the lead can no longer be moved, so every way of getting there asks first.
import { askConfirm } from "@/components/confirm-dialog";

export const NO_DEAL_TEXT =
  "El lead quedó en Oportunidad, pero no se ha creado su deal. Créalo desde Pipeline.";

export async function confirmLeadStage(company: string, from: string, to: string) {
  if (to !== "opportunity" || from === "opportunity") return true;
  return askConfirm(`¿Pasar ${company} a Oportunidad?`, {
    body: "Se creará su deal en el pipeline y el lead ya no se podrá mover de etapa.",
    confirmLabel: "Crear oportunidad",
  });
}
