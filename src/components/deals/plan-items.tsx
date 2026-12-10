// The milestones of a deal's joint action plan. A failed read is an error with a retry, never an empty plan (D2).
import { ScreenState } from "@/components/page";
import { Checkbox } from "@/components/ui/checkbox";
import type { useDealActions } from "@/components/deals/use-deal-actions";

export function PlanItems({ plan }: { plan: ReturnType<typeof useDealActions> }) {
  const { items, itemsPending, itemsError, reloadItems, toggle } = plan;
  return (
    <ScreenState isPending={itemsPending} error={itemsError} refetch={reloadItems}>
      <div className="space-y-1.5">
        {items.map((i) => (
          <label
            key={i.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border p-2.5 text-sm"
          >
            <Checkbox checked={i.done} onCheckedChange={(v) => toggle(i.id, !!v)} />
            <span
              className={`min-w-0 flex-1 break-words ${i.done ? "line-through opacity-60" : ""}`}
            >
              {i.title}
            </span>
            <span className="w-full pl-7 font-mono text-xs text-muted-foreground sm:ml-auto sm:w-auto sm:pl-0">
              {i.owner_side} · {i.due_date ?? "sin fecha"}
            </span>
          </label>
        ))}
      </div>
    </ScreenState>
  );
}
