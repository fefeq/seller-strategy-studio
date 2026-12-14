// specs/tanda-feedback-fede CA1 (F-013) and specs/tanda-detalles-fede CA1: a failed read of the companies is an error,
// never «no companies» (which would offer to create one again); a failed read of `profiles` alone opens the app when
// the company is still known. Fictional data, no network.
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { personName } from "@/lib/person-name";

const h = vi.hoisted(() => ({
  fail: "",
  members: [] as unknown[],
  currentOrg: { data: null as string | null, error: null as unknown },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => {
  const rows = (table: string) => {
    const result = () =>
      h.fail === table
        ? { data: null, error: { message: "Failed to fetch secreto" } }
        : { data: table === "org_members" ? h.members : null, error: null };
    const q: Record<string, unknown> = {};
    q.select = () => q;
    q.eq = () => q;
    q.maybeSingle = async () => result();
    q.then = (r: (v: unknown) => unknown) => r(result());
    return q;
  };
  const user = { id: "u1", email: "ana@example.com", user_metadata: {} };
  return {
    supabase: {
      rpc: async (name: string) =>
        name === "current_org" ? h.currentOrg : { data: 0, error: null },
      from: (t: string) => rows(t),
      auth: {
        getSession: async () => ({ data: { session: { access_token: "u1:1", user } } }),
        getUser: async () => ({ data: { user }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    },
  };
});

const member = (org_id: string) => ({
  org_id,
  role: "owner",
  created_at: "2026-01-01",
  organizations: { name: `Empresa ${org_id}`, currency: "EUR", website: null, archived_at: null },
});

let meQuery: typeof import("./use-me").meQuery;
const load = () => new QueryClient().fetchQuery({ ...meQuery, retry: false });
beforeEach(async () => {
  vi.resetModules();
  h.fail = "";
  h.members = [];
  h.currentOrg = { data: null, error: null };
  ({ meQuery } = await import("./use-me"));
});

describe("meQuery read errors", () => {
  it("rejects when org_members cannot be read", async () => {
    h.fail = "org_members";
    await expect(load()).rejects.toBeTruthy();
  });
  it("still answers «no companies» when the read worked", async () => {
    expect((await load())?.memberships).toEqual([]);
  });
});

describe("a failed read of profiles alone (tanda-detalles CA1)", () => {
  const failProfiles = () => {
    h.fail = "profiles";
    h.members = [member("o1"), member("o2")];
  };
  it("opens on the company the database says is current, with a fallback name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    failProfiles();
    h.currentOrg = { data: "o2", error: null };
    const me = await load();
    expect(me?.currentOrg?.org_id).toBe("o2");
    expect(me?.roles).toEqual(["owner"]);
    expect(personName(me)).toBe("ana");
    // Logged, without the error's text.
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("secreto");
    log.mockRestore();
  });
  it("with one company and no answer about the current one, opens on it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failProfiles();
    h.members = [member("o1")];
    h.currentOrg = { data: null, error: { message: "Failed to fetch" } };
    expect((await load())?.currentOrg?.org_id).toBe("o1");
  });
  it("with several companies and an empty answer about the current one, is an error too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failProfiles();
    await expect(load()).rejects.toBeTruthy();
  });
  it("with one company and an empty answer, opens on it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failProfiles();
    h.members = [member("o1")];
    expect((await load())?.currentOrg?.org_id).toBe("o1");
  });
  it("with several companies and no answer about the current one, is still an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failProfiles();
    h.currentOrg = { data: null, error: { message: "Failed to fetch" } };
    await expect(load()).rejects.toBeTruthy();
  });
});
