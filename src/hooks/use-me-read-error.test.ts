// specs/tanda-feedback-fede CA1 (F-013): a failed read of the person or their companies is an error, never «no
// companies» (which would offer to create one again). Fictional data, no network.
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ fail: "" }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => {
  const rows = (table: string) => {
    const result = () =>
      h.fail === table
        ? { data: null, error: { message: "Failed to fetch" } }
        : { data: table === "org_members" ? [] : null, error: null };
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.maybeSingle = async () => result();
    q.then = (r: (v: unknown) => unknown) => r(result());
    return q;
  };
  return {
    supabase: {
      rpc: async () => ({ data: 0, error: null }),
      from: (t: string) => rows(t),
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

let meQuery: typeof import("./use-me").meQuery;
beforeEach(async () => {
  vi.resetModules();
  h.fail = "";
  ({ meQuery } = await import("./use-me"));
});

describe("meQuery read errors", () => {
  it.each(["org_members", "profiles"])("rejects when %s cannot be read", async (table) => {
    h.fail = table;
    await expect(new QueryClient().fetchQuery({ ...meQuery, retry: false })).rejects.toBeTruthy();
  });
  it("still answers «no companies» when the read worked", async () => {
    const me = await new QueryClient().fetchQuery(meQuery);
    expect(me?.memberships).toEqual([]);
  });
});
