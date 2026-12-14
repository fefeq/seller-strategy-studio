import { useContext } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorText } from "@/lib/errors";

/**
 * specs/ui-amigable D18: the web written in «Lo básico» saved as the company's, with the same write as the Empresa
 * page (`organizations.website`, which only an Owner may update by RLS). Then «me» and the Empresa page read it again.
 */
export function useSaveCompanyWebsite(orgId: string | null | undefined) {
  // Read from the context so an isolated render (tests) without a QueryClientProvider still works.
  const qc = useContext(QueryClientContext);
  return async (url: string): Promise<boolean> => {
    if (!orgId || !url.trim()) return false;
    const { error } = await supabase
      .from("organizations")
      .update({ website: url.trim() })
      .eq("id", orgId)
      .select("id")
      .single();
    if (error) {
      toast.error(errorText(error));
      return false;
    }
    await Promise.all([
      qc?.invalidateQueries({ queryKey: ["me"] }),
      qc?.invalidateQueries({ queryKey: ["org-settings", orgId] }),
    ]);
    return true;
  };
}
