// specs/avisos-cupo CA2 (D2): the notice of a paused connection also sits on top of Leads. Fictional data, no network.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const h = vi.hoisted(() => ({
  roles: ["owner"] as string[],
  sources: [] as Record<string, unknown>[],
  columns: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["order", "eq", "not", "update"]) q[m] = () => q;
    q.select = (c: string) => {
      h.columns.push(c);
      return q;
    };
    q.then = (r: (v: unknown) => unknown) =>
      Promise.resolve({ data: table === "lead_sources" ? h.sources : [], error: null }).then(r);
    return q;
  };
  return { supabase: { from } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({
    data: { user: { id: "u1" }, roles: h.roles, currentOrg: { org_id: "o1", currency: "EUR" } },
  }),
}));
vi.mock("@/hooks/use-leads", () => ({
  useLeads: () => ({
    data: { leads: [], deals: [], segments: [], icps: [], accounts: [], sla: {}, qualSettings: {} },
    isPending: false,
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => ({}),
    useNavigate: () => vi.fn(),
  }),
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/flow-strip", () => ({ FlowStrip: () => null }));
vi.mock("@/components/background", () => ({ useLeadTouched: () => vi.fn() }));
vi.mock("@/components/leads/lead-detail", () => ({ LeadDetail: () => null }));
vi.mock("@/components/leads/upload-leads", () => ({ UploadLeadsButton: () => null }));
vi.mock("@/components/leads/lead-dialogs", () => ({
  AutoEnrichItem: () => null,
  NewLead: ({ variant }: { variant?: string }) => <button>{`Nuevo lead ${variant}`}</button>,
  SlaSettings: () => null,
}));
vi.mock("@/components/leads/lead-qualification", () => ({
  QualSettingsDialog: () => null,
  QualTag: () => null,
  QualifyPending: () => null,
  useQualifyPending: () => ({ shown: false }),
  leadQualView: () => null,
}));

import { Route } from "./leads.index";

const Screen = Route.options.component!;
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Screen />
    </QueryClientProvider>,
  );
const paused = {
  id: "s1",
  name: "Webhook Demo A",
  kind: "leads",
  active: false,
  paused_reason: "Límite diario",
  daily_limit: 200,
  max_per_request: 50,
  day_count: 20,
  day_date: new Date().toISOString().slice(0, 10),
};

beforeEach(() => {
  h.roles = ["owner"];
  h.sources = [];
  h.columns.length = 0;
});
afterEach(cleanup);

describe("Leads with a paused connection", () => {
  it("shows the notice, reads only the columns it needs and lowers the header's primary", async () => {
    h.sources = [paused];
    show();
    expect((await screen.findByRole("status")).textContent).toContain("Webhook Demo A");
    expect(h.columns.join()).not.toMatch(/\*|token_hash/);
    expect(screen.getByRole("button", { name: "Nuevo lead outline" })).toBeTruthy();
  });

  it("with nothing paused there is no notice", async () => {
    show();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
