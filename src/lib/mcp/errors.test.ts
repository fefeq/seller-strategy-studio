// @vitest-environment node
// specs/mcp-gasto CA5 and D6: an error reaches the MCP client through errorText, never with the provider's raw text.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
import { mcpErrorText, STORED_ERROR } from "@/lib/mcp/error-text";
import { ProviderError } from "@/lib/ai-gateway";
import { DriveError } from "@/lib/google-drive";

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

  it.each([
    "No se encontró el usuario ana@ficticia.test con la clave sk-ficticia-123",
    "Error de la fila: el correo de la persona es ana@ficticia.test",
  ])("an error in Spanish that is not ours does not pass: %s", async (message) => {
    const db = fakeDb({}, { fail: (op) => (op.table === "accounts" ? { message } : null) }).db;
    h.ctx = { db, orgId: ORG, userId: "u", roles: ["owner"] };
    expect(await said(handler("list_accounts")({}, {}))).toBe(errorText(null));
    h.db = fakeDb(
      { org_members: [{ org_id: ORG, user_id: "u" }] },
      { fail: (op) => (op.table === "profiles" ? { message } : null) },
    ).db;
    const sw = switchCompany.handler as unknown as (a: unknown, c: unknown) => Promise<unknown>;
    expect(await said(sw({ company_id: ORG }, { getUserId: () => "u" }))).toBe(errorText(null));
  });

  it("a fixed text of ours about the database stays (role)", async () => {
    const db = fakeDb(
      {},
      { fail: () => ({ message: "permission denied for table accounts", code: "42501" }) },
    ).db;
    h.ctx = { db, orgId: ORG, userId: "u", roles: ["owner"] };
    expect(await said(handler("list_accounts")({}, {}))).toBe(
      errorText({ message: "permission denied", code: "42501" }),
    );
  });

  it("our own messages pass through", async () => {
    h.ctx = { db: fakeDb().db, orgId: ORG, userId: "u", roles: ["owner"] };
    expect(await said(handler("drive_read_file")({ file: "esto no es un enlace" }, {}))).toBe(
      "Eso no parece un enlace de Google Drive. Copia el enlace del archivo o carpeta desde Drive.",
    );
    expect(await said(handler("drive_list_account_files")({ account_id: ORG }, {}))).toContain(
      "No encuentro esa cuenta en esta empresa.",
    );
    expect(await said(handler("list_accounts")({ limit: 999 }, {}))).not.toBe(errorText(null));
  });

  it.each([
    new ProviderError(
      "La clave de OpenRouter no es válida. Revisa el secreto OPENROUTER_API_KEY.",
      401,
    ),
    new DriveError("Google Drive no ha respondido. Inténtalo de nuevo en un momento.", 500),
  ])("a provider error carries our text, not a session one: $name %s", (e) => {
    expect(mcpErrorText(e)).toBe(e.message);
  });
});

describe("an error kept in the database and returned as data", () => {
  it("get_stripe_metrics does not repeat it", async () => {
    h.ctx = {
      db: fakeDb({
        stripe_connections: [
          { org_id: ORG, status: "error", last_error: "clave rk_ficticia de ana@ficticia.test" },
        ],
      }).db,
      orgId: ORG,
      userId: "u",
      roles: ["owner"],
    };
    const out = JSON.stringify(await handler("get_stripe_metrics")({}, {}));
    expect(out).not.toContain("ficticia");
    expect(out).toContain(STORED_ERROR);
  });
});

describe("the provider's words inside a sentence of ours (Apollo, Parallel)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const answer = (status: number, body: string) => {
    vi.stubEnv("LOVABLE_API_KEY", "k");
    vi.stubEnv("PARALLEL_API_KEY", "k");
    vi.stubGlobal("fetch", async () => new Response(body, { status }));
  };
  const thrown = async (p: Promise<unknown>) =>
    p.then(
      () => null,
      (e: unknown) => e,
    );

  it("Parallel 422 does not repeat the body; a 429 keeps our text", async () => {
    const { createTaskRun } = await import("@/lib/parallel-gateway");
    answer(422, "correo ana@ficticia.test rechazado");
    expect(mcpErrorText(await thrown(createTaskRun("t", "core", {})))).toBe(errorText(null));
    answer(429, "x");
    expect(mcpErrorText(await thrown(createTaskRun("t", "core", {})))).toContain(
      "Parallel está frenando",
    );
  });
});
