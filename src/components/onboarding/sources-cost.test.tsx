// specs/arreglos-auditoria · P-042: the cost of Fuentes carries its currency. The catalogue prices are in euros
// (orchestrator/planner.ts), so they are labelled in euros whatever the company currency is: never relabelled.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      user: { id: "user-1" },
      currentOrg: { org_id: "org-1", website: "acme.test", currency: "USD" },
    },
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/components/drive", () => ({ DriveSetupButton: () => null, DriveRefButton: () => null }));
vi.mock("@/lib/background.functions", () => ({ startBackgroundJob: vi.fn() }));

import { SourcesStep } from "./sources";

afterEach(cleanup);

describe("SourcesStep: cost (P-042)", () => {
  it("shows the amount with its currency", () => {
    render(<SourcesStep depth="express" onStarted={() => {}} />);
    expect(screen.getByText(/0,02\s€ en fuentes de pago/)).toBeInTheDocument();
  });
});
