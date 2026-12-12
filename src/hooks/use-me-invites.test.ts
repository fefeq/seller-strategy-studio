// specs/tanda-flujos-menores CA8 (P-059): meQuery reads the accept_invites answer. Fictional data, no network.
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rpc: { data: 0, error: null } as { data: unknown; error: unknown },
  members: [] as unknown[],
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { success: h.success, error: h.error } }));
vi.mock("@/integrations/supabase/client", () => {
  const rows = (data: unknown) => {
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.update = () => q;
    q.maybeSingle = async () => ({ data: { id: "u1", current_org_id: "o1" } });
    q.then = (r: (v: unknown) => unknown) => r({ data, error: null });
    return q;
  };
  return {
    supabase: {
      rpc: async () => h.rpc,
      from: (t: string) => rows(t === "org_members" ? h.members : null),
      auth: {
        getSession: async () => ({
          data: { session: { access_token: "u1:1", user: { id: "u1" } } },
        }),
        getUser: async () => ({ data: { user: { id: "u1" } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    },
  };
});

const member = (org_id: string, name: string, role: string, created_at: string) => ({
  org_id,
  role,
  created_at,
  organizations: { name, currency: "EUR", website: null, archived_at: null },
});

let meQuery: typeof import("./use-me").meQuery;
beforeEach(async () => {
  vi.resetModules();
  h.success.mockClear();
  h.error.mockClear();
  h.rpc = { data: 0, error: null };
  h.members = [
    member("o1", "Antigua", "owner", "2026-01-01T00:00:00Z"),
    member("o2", "Acme", "sales_leader", "2026-12-12T10:00:00Z"),
  ];
  ({ meQuery } = await import("./use-me"));
});

describe("accept_invites in meQuery", () => {
  it("announces the company joined, with «Ir a X» when it is not the current one", async () => {
    h.rpc = { data: 1, error: null };
    await new QueryClient().fetchQuery(meQuery);
    expect(h.success).toHaveBeenCalledTimes(1);
    expect(h.success.mock.calls[0]![0]).toBe("Te uniste a Acme como Sales Leader.");
    expect(h.success.mock.calls[0]![1]).toMatchObject({ action: { label: "Ir a Acme" } });
  });
  it("is silent when nothing was accepted", async () => {
    await new QueryClient().fetchQuery(meQuery);
    expect(h.success).not.toHaveBeenCalled();
    expect(h.error).not.toHaveBeenCalled();
  });
  it("shows the RPC error through errorText and still loads the person", async () => {
    h.rpc = { data: null, error: { message: "permission denied", code: "42501" } };
    const me = await new QueryClient().fetchQuery(meQuery);
    expect(h.error).toHaveBeenCalledTimes(1);
    expect(h.error.mock.calls[0]![0]).toMatch(/rol/);
    expect(me?.memberships).toHaveLength(2);
  });
});
