// specs/onboarding-v3 H5 («creo una empresa y no aparece»): with a similar company the form says why it looks the same,
// creating is one explicit click, and entering the existing one says that nothing was created. Fictional data, no network.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpc: [] as { fn: string; args: unknown }[],
  writes: [] as unknown[],
  ok: [] as string[],
}));

vi.mock("@/lib/session", () => ({ validatedUser: async () => ({ id: "user-ana" }) }));
vi.mock("sonner", () => ({
  toast: { error: () => undefined, success: (m: string) => h.ok.push(m) },
}));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  useNavigate: () => () => undefined,
}));
vi.mock("@/lib/analytics", () => ({ track: () => undefined }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (fn: string, args: unknown) => {
      h.rpc.push({ fn, args });
      return { error: null };
    },
    from: () => ({
      update: (payload: unknown) => ({
        eq: async () => {
          h.writes.push(payload);
          return { error: null };
        },
      }),
    }),
  },
}));

import { OrgCreateForm } from "./org-create";

const postin = {
  org_id: "org-postin",
  role: "owner",
  name: "Postin",
  currency: "EUR",
  website: "https://www.postinapp.com",
  archived: false,
};

function show(name: string, web = "") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrgCreateForm orgs={[postin]} location="test" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByPlaceholderText("Nombre de la empresa"), {
    target: { value: name },
  });
  if (web) fireEvent.change(screen.getByPlaceholderText("empresa.com"), { target: { value: web } });
}

beforeEach(() => {
  h.rpc = [];
  h.writes = [];
  h.ok = [];
});
afterEach(cleanup);

describe("Nueva empresa con una empresa parecida (H5)", () => {
  it("explains why it looks the same and hides the generic create button", () => {
    show("Postin v4", "postinapp.com");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Ya tienes «Postin», que usa la misma web (postinapp.com). Si es la misma empresa, entra en ella: no se creará ninguna nueva.",
    );
    expect(
      screen.queryByRole("button", { name: "Crear y empezar la puesta en marcha" }),
    ).toBeNull();
  });

  it("«Crear … como empresa nueva» creates it in one click", async () => {
    show("Postin v4", "postinapp.com");
    fireEvent.click(screen.getByRole("button", { name: "Crear «Postin v4» como empresa nueva" }));
    await waitFor(() => expect(h.rpc).toHaveLength(1));
    expect(h.rpc[0]).toMatchObject({
      fn: "create_organization_full",
      args: { _name: "Postin v4", _website: "postinapp.com" },
    });
  });

  it("«No crear» enters the existing one, creates nothing and says so", async () => {
    show("Postin v4", "postinapp.com");
    fireEvent.click(screen.getByRole("button", { name: "No crear: ir a «Postin»" }));
    await waitFor(() =>
      expect(h.ok).toEqual(["No se creó ninguna empresa nueva: estás en «Postin»."]),
    );
    expect(h.rpc).toEqual([]);
    expect(h.writes).toEqual([{ current_org_id: "org-postin" }]);
  });

  it("without a similar company the usual button stays", () => {
    show("Acme Logistics");
    expect(
      screen.getByRole("button", { name: "Crear y empezar la puesta en marcha" }),
    ).toBeEnabled();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
