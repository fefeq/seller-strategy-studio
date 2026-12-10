// specs/arreglos-auditoria · D2: a failed read of the joint action plan is an error with a retry, never an empty plan.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TableResult } from "@/test/table-db";

const results = vi.hoisted(() => ({}) as Record<string, TableResult>);
vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("@/test/table-db")).tableDb(results),
}));

import { PlanItems } from "./plan-items";
import { useDealActions } from "./use-deal-actions";

function Plan() {
  return <PlanItems plan={useDealActions("d1")} />;
}
const show = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Plan />
    </QueryClientProvider>,
  );

afterEach(cleanup);

describe("joint action plan: reading the milestones", () => {
  it("says it failed and reads again on «Reintentar»", async () => {
    results.mutual_action_items = { data: null, error: { message: "Failed to fetch" } };
    show();
    const retry = await screen.findByRole("button", { name: "Reintentar" });
    results.mutual_action_items = {
      data: [{ id: "i1", title: "Revisión de seguridad", done: false, owner_side: "cliente" }],
      error: null,
    };
    fireEvent.click(retry);
    expect(await screen.findByText("Revisión de seguridad")).toBeInTheDocument();
  });
});
