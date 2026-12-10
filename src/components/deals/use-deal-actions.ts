// The writes of a deal's panel that save on their own: the joint action plan and the discount request.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useOnce } from "@/hooks/use-once";
import { errorText } from "@/lib/errors";

export function useDealActions(dealId: string) {
  const qc = useQueryClient();
  const itemsQ = useQuery({
    queryKey: ["map", dealId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mutual_action_items")
        .select("*")
        .eq("deal_id", dealId)
        .order("due_date");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [newItem, setNewItem] = useState("");
  const [due, setDue] = useState("");
  const [side, setSide] = useState("nosotros");
  const refresh = () => qc.invalidateQueries({ queryKey: ["map", dealId] });

  const [addItem, adding] = useOnce(async () => {
    const { error } = await supabase
      .from("mutual_action_items")
      .insert({ deal_id: dealId, title: newItem, due_date: due || null, owner_side: side });
    if (error) return void toast.error(errorText(error));
    setNewItem("");
    setDue("");
    refresh();
  });
  async function toggle(id: string, done: boolean) {
    const { error } = await supabase.from("mutual_action_items").update({ done }).eq("id", id);
    if (error) toast.error(errorText(error));
    refresh();
  }
  const [requestDiscount, requesting] = useOnce(
    async (request: { title: string; evidence: string }) => {
      const { error } = await supabase.from("approvals").insert({ kind: "discount", ...request });
      if (error) return void toast.error(errorText(error));
      toast.success("Solicitud enviada a Deal Desk.");
    },
  );

  return {
    items: itemsQ.data ?? [],
    itemsPending: itemsQ.isPending,
    // Milestones already on screen stay there if a later refresh fails.
    itemsError: itemsQ.data ? null : itemsQ.error,
    reloadItems: itemsQ.refetch,
    newItem,
    setNewItem,
    due,
    setDue,
    side,
    setSide,
    addItem,
    adding,
    toggle,
    requestDiscount,
    requesting,
  };
}
