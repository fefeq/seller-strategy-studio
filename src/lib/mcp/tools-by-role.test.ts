// @vitest-environment node
// specs/mcp-gasto CA4 and D8: what a client gets from `tools/list` and `tools/call`, through the SDK's real handler
// (a token signed with a test key; the database is a fake). Fictional data.
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createTanStackMcpHandler } from "@lovable.dev/mcp-js/stacks/tanstack";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/mcp/supabase", () => ({ supabaseForUser: () => h.db }));

import mcp from "@/lib/mcp/index";
import { TOOLS } from "@/lib/agent/tools";

const ORG = "org-1";
const USER = "11111111-1111-4111-8111-111111111111";
const DENIED = "Tu rol en esta empresa no permite esta acción";
const UNREAD = "No pude leer tu rol en la empresa. Prueba de nuevo en unos minutos.";
/** No `roles` in the registry: the check is inside the tool. */
const OWNER_ONLY = ["delete_segment", "delete_icp", "delete_pillar"];
const LEADERS_ONLY = ["get_real_metrics", "get_segment_coverage"];

let token = "";
const issuer = mcp.auth!.issuer;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "test", alg: "RS256", use: "sig" };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes("/.well-known/oauth-authorization-server") || url.includes("openid-config"))
      return Response.json({ issuer, jwks_uri: `${issuer}/jwks.json` });
    if (url === `${issuer}/jwks.json`) return Response.json({ keys: [jwk] });
    throw new Error("unexpected request");
  });
  token = await new SignJWT({ client_id: "test-client" })
    .setProtectedHeader({ alg: "RS256", kid: "test", typ: "at+jwt" })
    .setIssuer(issuer)
    .setAudience("authenticated")
    .setSubject(USER)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(privateKey);
});
afterAll(() => vi.unstubAllGlobals());

const handler = createTanStackMcpHandler(mcp, { resourcePath: "/mcp" });

async function rpc(method: string, params: unknown = {}) {
  const request = new Request("https://nokko.test/mcp", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const res = await handler({ request } as never);
  const body = await res.text();
  const data = body.startsWith("{") ? body : /^data: (.*)$/m.exec(body)?.[1];
  return JSON.parse(data ?? "null") as {
    result?: { tools?: { name: string }[]; content?: { text: string }[]; isError?: boolean };
    error?: { message: string };
  };
}

const listed = async () => (await rpc("tools/list")).result!.tools!.map((t) => t.name);
const called = async (name: string, args: unknown = {}) => {
  const r = await rpc("tools/call", { name, arguments: args });
  return r.result?.content?.[0]?.text ?? r.error?.message ?? "";
};

function seed(role: string | null, unreadable?: string) {
  const fake = fakeDb(
    {
      profiles: [{ id: USER, current_org_id: role ? ORG : null }],
      org_members: role ? [{ org_id: ORG, user_id: USER, role }] : [],
      organizations: [{ id: ORG, name: "Ficticia", currency: "EUR" }],
    },
    {
      fail: (op) =>
        op.table === unreadable && op.op === "select" ? { message: "upstream timeout" } : null,
    },
  );
  h.db = fake.db;
  return fake;
}

describe("MCP tools by role (CA4)", () => {
  it.each(["owner", "sales_leader", "deal_desk", "ae", "sdr", "marketing"])(
    "%s is listed exactly the registry tools canUseTool allows",
    async (role) => {
      seed(role);
      const names = new Set(await listed());
      for (const t of TOOLS)
        expect(names.has(t.name), t.name).toBe(
          OWNER_ONLY.includes(t.name)
            ? role === "owner"
            : !t.roles || (t.roles as string[]).includes(role),
        );
      for (const n of LEADERS_ONLY)
        expect(names.has(n), n).toBe(role === "owner" || role === "sales_leader");
      for (const n of ["list_companies", "switch_company", "get_team_rules"])
        expect(names.has(n), n).toBe(true);
    },
  );

  it.each([
    ["set_currency", { currency: "USD" }],
    ["delete_icp", { id: USER, name: "Ficticio" }],
    ["get_advisor_recommendations", {}],
    ["get_real_metrics", {}],
    ["get_segment_coverage", {}],
  ])("calling %s hidden from the role answers the permission text", async (name, args) => {
    seed("ae");
    expect(await called(name, args)).toBe(DENIED);
  });

  it("without an active company the role tools are not listed", async () => {
    seed(null);
    const names = await listed();
    expect(names).toContain("switch_company");
    expect(names).not.toContain("set_currency");
  });

  it.each(["profiles", "org_members"])(
    "if %s cannot be read, everything is listed and running says to try again",
    async (table) => {
      seed("ae", table);
      const names = await listed();
      for (const n of ["set_currency", ...LEADERS_ONLY, "list_accounts"])
        expect(names, n).toContain(n);
      expect(await called("set_currency", { currency: "USD" })).toBe(UNREAD);
      expect(await called("list_accounts")).toBe(UNREAD);
    },
  );

  it.each(["set_currency", "list_accounts"])(
    "calling %s reads the company and role once",
    async (name) => {
      const fake = seed("owner");
      await called(name, name === "set_currency" ? { currency: "USD" } : {});
      for (const table of ["profiles", "org_members", "organizations"])
        expect(
          fake.log.filter((q) => q.table === table && q.op === "select"),
          table,
        ).toHaveLength(1);
    },
  );
});
