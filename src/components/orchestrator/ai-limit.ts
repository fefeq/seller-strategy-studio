// The monthly AI cap in US$ (specs/tope-ia-usd D5), written the same way from Gasto and from the Puesta en marcha
// (specs/tope-puesta-en-marcha D7, D11, S3).
import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorText } from "@/lib/errors";
import type { TablesInsert } from "@/integrations/supabase/types";

/** AI is billed in USD and never converted; a charge under a cent is not shown as zero. */
export const usd = (n: number) =>
  n > 0 && n < 0.01 ? "menos de US$ 0,01" : `US$ ${n.toFixed(2).replace(".", ",")}`;

/**
 * Digits with an optional comma or dot; empty is «no cap». «1.500» could be fifteen hundred or one and a half, so it
 * is refused; «0.125» cannot be thousands.
 */
export function parseAiLimit(text: string): { value: number | null } | { error: string } {
  const v = text.trim();
  if (v === "") return { value: null };
  const thousands = /^(\d+)[.,]\d{3}(?!\d)/.exec(v);
  if (thousands && Number(thousands[1]) !== 0)
    return { error: "Escribe el monto sin separador de miles, por ejemplo 1500." };
  const n = /^\d+([.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n)) return { error: "Escribe un importe en US$, por ejemplo 20." };
  return { value: n };
}

/** Saves it (only the Owner passes RLS), says how it went and refreshes what reads it. False = not saved. */
export async function saveAiLimit(qc: QueryClient, value: number | null): Promise<boolean> {
  // The column (migration 0120) is not in the generated types until they are regenerated.
  const row = {
    ai_monthly_limit_usd: value,
    updated_at: new Date().toISOString(),
  } as unknown as TablesInsert<"org_budgets">;
  try {
    const { error } = await supabase.from("org_budgets").upsert(row, { onConflict: "org_id" });
    if (error) throw error;
  } catch (e) {
    toast.error(errorText(e));
    return false;
  }
  toast.success(
    value === null
      ? "Sin tope de IA: no habrá avisos ni pausa."
      : `Tope mensual de IA: ${usd(value)}.`,
  );
  void qc.invalidateQueries({ queryKey: ["orchestrator-status"] });
  return true;
}
