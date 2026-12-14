// @vitest-environment node
// specs/mcp-gasto CA5 and D6: an error reaches the MCP client through errorText, never with the provider's raw text.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const SECRET =
  "upstream failed: key sk-ficticia-123 for user ana@ficticia.test with prompt SECRETO";
const h = vi.hoisted(() => ({ ctx: null as unknown, db: null as unknown }));
vi.mock("@/lib/mcp/context", async (orig) => ({
  ...(await orig<typeof import("@/lib/mcp/context")>()),
  mcpCtx: async () => h.ctx,
}));
vi.mock("@/lib/mcp/supabase", () => ({ supabaseForUser: () => h.db }));

import { agentMcpTools } from "@/lib/mcp/tools/agent-tools";
import { switchCompany } from "@/lib/mcp/tools/companies";
import { errorText } from "@/lib/errors";

const ORG = "11111111-1111-4111-8111-111111111111";
const GENERIC = errorText(new Error(SECRET));

/** Every query of `table` answers with the provider's text. */
const failing = (table: string) =>
  fakeDb(
    { org_members: [{ org_id: ORG, user_id: "u", role: "owner" }] },
    { fail: (op) => (op.table === table ? { message: SECRET } : null) },
  ).db;

const handler = (name: string) =>
  agentMcpTools.find((t) => t.name === name)!.handler as unknown as (
    a: unknown,
    c: unknown,
  ) => Promise<unknown>;

const said = async (p: Promise<unknown>) => {
  try {
    await p;
    return "resolved";
  } catch (e) {
    return (e as Error).message;
  }
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("errors to the MCP client (CA5)", () => {
  it("the generic text does not carry the provider's", () => {
    expect(GENERIC).not.toContain("sk-ficticia-123");
  });

  it("a read tool", async () => {
    h.ctx = { db: failing("accounts"), orgId: ORG, userId: "u", roles: ["owner"] };
    expect(await said(handler("list_accounts")({}, {}))).toBe(GENERIC);
  });

  it("switch_company", async () => {
    h.db = failing("profiles");
    const auth = { getUserId: () => "u" };
    expect(
      await said(
        (switchCompany.handler as unknown as (a: unknown, c: unknown) => Promise<unknown>)(
          { company_id: ORG },
          auth,
        ),
      ),
    ).toBe(GENERIC);
  });

  it("our own message in Spanish passes through", async () => {
    h.ctx = { db: fakeDb().db, orgId: ORG, userId: "u", roles: ["owner"] };
    expect(await said(handler("list_accounts")({ limit: 999 }, {}))).not.toBe("resolved");
    expect(await said(handler("drive_read_file")({ file: "no-es-un-enlace drive" }, {}))).not.toBe(
      GENERIC,
    );
  });
});
