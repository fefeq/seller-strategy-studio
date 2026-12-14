// @vitest-environment node
// specs/mcp-gasto CA4: `tools/list` by MCP shows only what the role can use (the SDK builds the list from
// createAppContext + enabled), and the check when a tool runs stays. Fictional data.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext, ToolContext } from "@lovable.dev/mcp-js";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({ db: null as unknown, ctx: null as unknown }));
vi.mock("@/lib/mcp/supabase", () => ({ supabaseForUser: () => h.db }));
vi.mock("@/lib/mcp/context", async (orig) => {
  const real = await orig<typeof import("@/lib/mcp/context")>();
  return { ...real, mcpCtx: async (c: never) => h.ctx ?? real.mcpCtx(c) };
});

import mcp from "@/lib/mcp/index";
import { TOOLS } from "@/lib/agent/tools";

const ORG = "org-1";
const USER = "11111111-1111-4111-8111-111111111111";
const auth = { isAuthenticated: () => true, getUserId: () => USER } as unknown as AuthContext;

const seed = (role: string | null) => {
  h.db = fakeDb({
    profiles: [{ id: USER, current_org_id: role ? ORG : null }],
    org_members: role ? [{ org_id: ORG, user_id: USER, role }] : [],
    organizations: [{ id: ORG, name: "Ficticia", currency: "EUR" }],
  }).db;
};

/** What the SDK does for `tools/list`: one app context per request, then each tool's `enabled`. */
async function listed() {
  const appContext = await mcp.createAppContext!({ auth, signal: undefined as never });
  return mcp.tools
    .filter((t) => !t.enabled || t.enabled({ appContext: appContext as never }))
    .map((t) => t.name);
}

const LEADERS_ONLY = ["get_real_metrics", "get_segment_coverage"];

beforeEach(() => {
  h.ctx = null;
});

describe("MCP tools by role (CA4)", () => {
  it("an AE does not see set_currency, set_play_enabled nor the finance metrics", async () => {
    seed("ae");
    const names = await listed();
    for (const n of ["set_currency", "set_play_enabled", ...LEADERS_ONLY])
      expect(names, n).not.toContain(n);
    for (const n of ["list_companies", "switch_company", "get_team_rules", "list_accounts"])
      expect(names, n).toContain(n);
  });

  it.each(["owner", "sales_leader", "deal_desk", "ae", "sdr", "marketing"])(
    "%s sees exactly the registry tools canUseTool allows",
    async (role) => {
      seed(role);
      const names = new Set(await listed());
      for (const t of TOOLS)
        expect(names.has(t.name), t.name).toBe(!t.roles || (t.roles as string[]).includes(role));
      for (const n of LEADERS_ONLY)
        expect(names.has(n), n).toBe(role === "owner" || role === "sales_leader");
    },
  );

  it("without an active company the list still answers, without the role tools", async () => {
    seed(null);
    const names = await listed();
    expect(names).toContain("switch_company");
    expect(names).not.toContain("set_currency");
  });

  it("conditional tools tell the SDK to build the app context", () => {
    for (const t of mcp.tools.filter((x) => x.enabled))
      expect((t as { requiresAppContext?: boolean }).requiresAppContext, t.name).toBe(true);
  });

  it("the check when it runs stays (a cached list, or the role changed by switch_company)", async () => {
    seed("ae");
    h.ctx = {
      db: h.db,
      orgId: ORG,
      userId: USER,
      roles: ["ae"],
      currency: "EUR",
      orgName: "Ficticia",
    };
    const tool = mcp.tools.find((t) => t.name === "set_currency")!;
    await expect(
      tool.handler({ currency: "USD" }, {} as ToolContext<never>) as Promise<unknown>,
    ).rejects.toThrow("Tu rol en esta empresa no permite esta acción");
  });
});
