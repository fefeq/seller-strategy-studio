// specs/ui-amigable capa 4 (R7): the row trigger reads «Más acciones» and its name says which record.
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({ useMe: () => ({ data: { user: { id: "u1" } } }) }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/background.functions", () => ({ startBackgroundJob: vi.fn() }));
vi.mock("@/components/background", () => ({ useLeadTouched: () => vi.fn() }));

import { AccountQuickActions } from "./quick-actions";

afterEach(cleanup);

describe("row «Más acciones»", () => {
  it("includes the account's name in its accessible name", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AccountQuickActions
          account={{ id: "a1", name: "Norte SA", domain: null, owner_id: null }}
        />
      </QueryClientProvider>,
    );
    const trigger = screen.getByRole("button", { name: "Más acciones de Norte SA" });
    expect(trigger).toHaveTextContent("Más acciones");
  });
});
