// specs/arreglos-auditoria · F-001: «Guardar y seguir» in step 4 marks the empty fields and says so by the button.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const apply = vi.hoisted(() => vi.fn(async () => [] as { ok: boolean }[]));
const segs = vi.hoisted(() => [
  { id: "s1", name: "Pyme", acv_min: 1, acv_max: 2, win_rate_target: 20, ae_quota: null },
]);

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: segs }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => apply }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({ useCurrency: () => ({ currency: "EUR", symbol: "€" }) }));
const setup = vi.hoisted(() => ({ data: { positioning: {} } }));
vi.mock("@/hooks/use-setup", () => ({ useSetup: () => ({ data: setup }) }));
vi.mock("@/hooks/use-setup-guide", () => ({ useSetupGuide: () => ({}) }));
vi.mock("@/components/agent", () => ({ useAgent: () => ({ open: vi.fn() }) }));
vi.mock("@/components/stage-settings", () => ({ useStages: () => ({ stages: [] }) }));
vi.mock("@/components/setup/guide", () => ({ NextStepMessage: () => null }));
vi.mock("@/components/account-import", () => ({ AccountImport: () => null }));
vi.mock("@/lib/agent.functions", () => ({ applySetupItems: vi.fn() }));

import { StepForm } from "./wizard";

afterEach(cleanup);

describe("StepForm benchmarks (F-001)", () => {
  it("marks the empty quota and explains it next to the button", () => {
    render(<StepForm id="benchmarks" proposal={null} onSaved={vi.fn()} />);
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Guardar y seguir" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Faltan.*Pyme/);
    const quotas = screen.getAllByLabelText(/Cuota anual AE/);
    expect(quotas.length).toBeGreaterThan(0);
    for (const q of quotas) expect(q).toHaveAttribute("aria-invalid", "true");
    for (const w of screen.getAllByLabelText(/Win rate %/))
      expect(w).not.toHaveAttribute("aria-invalid", "true");
  });
});
