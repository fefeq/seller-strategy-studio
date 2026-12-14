// @vitest-environment node
// specs/mcp-gasto CA3: the MCP tools that pay a model announce themselves neither as read-only nor as idempotent,
// so a client does not approve them by itself.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MCP_AI_TOOLS } from "@/lib/mcp/ai-limit";
import { agentMcpTools } from "@/lib/mcp/tools/agent-tools";

type Listed = { name: string; annotations?: Record<string, boolean> };
const manifest = JSON.parse(readFileSync(".lovable/mcp/manifest.json", "utf8")) as {
  mcp: { tools: Listed[] };
};

describe.each([
  ["server", agentMcpTools as unknown as Listed[]],
  ["manifest", manifest.mcp.tools],
])("annotations of the AI tools in the %s (CA3)", (_where, tools) => {
  it.each(MCP_AI_TOOLS)("%s has no readOnlyHint nor idempotentHint", (name) => {
    const a = tools.find((t) => t.name === name)!.annotations!;
    expect(a).not.toHaveProperty("readOnlyHint");
    expect(a).not.toHaveProperty("idempotentHint");
  });

  it("the other reads keep them", () => {
    expect(tools.find((t) => t.name === "list_accounts")!.annotations).toMatchObject({
      readOnlyHint: true,
      idempotentHint: true,
    });
  });
});
