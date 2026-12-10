// specs/arreglos-auditoria · P-019: moving a lead to Oportunidad asks first (it creates a deal and the lead can no
// longer be moved), and a move that created no deal is said out loud.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  confirm: vi.fn(),
  updates: [] as unknown[],
  dealId: "d1" as string | null,
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: h.success, error: h.error } }));
vi.mock("@/components/confirm-dialog", () => ({ askConfirm: h.confirm }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (patch: unknown) => {
        h.updates.push(patch);
        return {
          eq: () => ({
            select: () => ({ single: async () => ({ data: { deal_id: h.dealId }, error: null }) }),
          }),
        };
      },
    }),
  },
}));
vi.mock("@/hooks/use-me", () => ({ useCurrency: () => ({ symbol: "€" }) }));
vi.mock("@/components/background", () => ({ useLeadTouched: () => vi.fn() }));
vi.mock("@/components/email-verification", () => ({
  useEmailVerifications: () => ({}),
  EmailVerificationMark: () => null,
}));
vi.mock("@/components/entity-combobox", () => ({
  useAccountOptions: () => ({ data: [] }),
  EntityCombobox: () => null,
}));
vi.mock("@/components/ui/sheet", () => ({
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@/components/leads/lead-qualification", () => ({ QualificationPanel: () => null }));
vi.mock("@/components/leads/lead-flow", () => ({ LeadFlowPanel: () => null }));
vi.mock("@/components/date-field", () => ({ DateField: () => null }));
vi.mock("@/components/fields", () => ({
  Field: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Pick: (p: { value: string; options: Record<string, string>; onChange: (v: string) => void }) => (
    <select value={p.value} onChange={(e) => p.onChange(e.target.value)}>
      {Object.entries(p.options).map(([k, l]) => (
        <option key={k} value={k}>
          {l}
        </option>
      ))}
    </select>
  ),
}));

import type { Lead, LeadsData } from "@/hooks/use-leads";
import { DEFAULT_LEAD_SLA } from "@/lib/lead-funnel";
import { confirmLeadStage } from "./confirm-opportunity";
import { LeadDetail } from "./lead-detail";

const lead = {
  id: "l1",
  company: "Acme",
  stage: "sql",
  created_at: "2026-12-01T00:00:00Z",
} as unknown as Lead;
const data = { sla: DEFAULT_LEAD_SLA, segments: [], members: [] } as unknown as LeadsData;

function saveAsOpportunity() {
  render(<LeadDetail lead={lead} data={data} canDelete={false} onClose={vi.fn()} />);
  const stage = screen
    .getAllByRole("combobox")
    .find((s) => s.querySelector('option[value="opportunity"]'))!;
  fireEvent.change(stage, { target: { value: "opportunity" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
}

beforeEach(() => {
  h.confirm.mockReset().mockResolvedValue(true);
  h.updates.length = 0;
  h.dealId = "d1";
  h.success.mockReset();
  h.error.mockReset();
});
afterEach(cleanup);

describe("P-019: confirmLeadStage (board, menu and drag)", () => {
  it("asks only when the move creates a deal", async () => {
    expect(await confirmLeadStage("Acme", "new", "mql")).toBe(true);
    expect(await confirmLeadStage("Acme", "opportunity", "opportunity")).toBe(true);
    expect(h.confirm).not.toHaveBeenCalled();
    h.confirm.mockResolvedValue(false);
    expect(await confirmLeadStage("Acme", "sql", "opportunity")).toBe(false);
    expect(String(h.confirm.mock.calls[0]![0])).toContain("Acme");
  });
});

describe("P-019: lead panel", () => {
  it("saves nothing if the person does not confirm", async () => {
    h.confirm.mockResolvedValue(false);
    saveAsOpportunity();
    await waitFor(() => expect(h.confirm).toHaveBeenCalled());
    expect(h.updates).toEqual([]);
  });
  it("a double click asks and saves once", async () => {
    let answer!: (ok: boolean) => void;
    h.confirm.mockImplementation(() => new Promise<boolean>((r) => (answer = r)));
    saveAsOpportunity();
    fireEvent.click(screen.getByRole("button", { name: /Guardar|Guardando/ }));
    expect(h.confirm).toHaveBeenCalledTimes(1);
    answer(true);
    await waitFor(() => expect(h.success).toHaveBeenCalled());
    expect(h.updates).toHaveLength(1);
  });
  it("saves after confirming", async () => {
    saveAsOpportunity();
    await waitFor(() => expect(h.success).toHaveBeenCalled());
    expect(h.updates).toHaveLength(1);
  });
  it("says so when no deal was created", async () => {
    h.dealId = null;
    saveAsOpportunity();
    await waitFor(() => expect(h.error).toHaveBeenCalledWith(expect.stringMatching(/deal/)));
    expect(h.success).not.toHaveBeenCalled();
  });
});
