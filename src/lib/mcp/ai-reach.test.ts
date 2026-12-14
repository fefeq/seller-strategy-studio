// @vitest-environment node
// specs/mcp-gasto D8: every tool that MCP runs and that ends up calling a model is in MCP_AI_TOOLS (the gate and the
// annotations hang from that list). Found by walking the code with the TypeScript checker: from each tool's `run`
// (or `handler`), every function it references, down to the calls that pay a provider. ai-sources.test.ts guards that
// there is no other way to a provider.
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";
import { MCP_AI_TOOLS } from "@/lib/mcp/ai-limit";
import { agentMcpTools } from "@/lib/mcp/tools/agent-tools";
import { TOOLS } from "@/lib/agent/tools";
import mcp from "@/lib/mcp/index";

const SINKS = new Set([
  "ask",
  "askOwn",
  "askJev",
  "askPinned",
  "meteredFetch",
  "streamText",
  "generateText",
  "streamObject",
  "generateObject",
]);
const SINK_FILES = /src\/lib\/(ai-gateway|jev\.server|ai-pinned|ai-usage)\.ts$|node_modules\/ai\//;

const dirs = ["src/lib/agent/tools", "src/lib/mcp/tools"];
const files = dirs.flatMap((d) =>
  readdirSync(d)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
    .map((f) => resolve(d, f)),
);

/** Tool name → whether its body reaches a model. */
const reaches = new Map<string, boolean>();

beforeAll(() => {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve("tsconfig.json"),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => {},
    },
  )!;
  const program = ts.createProgram(files, { ...config.options, noEmit: true });
  const checker = program.getTypeChecker();

  const declarationsOf = (id: ts.Identifier) => {
    let symbol = ts.isShorthandPropertyAssignment(id.parent)
      ? checker.getShorthandAssignmentValueSymbol(id.parent)
      : checker.getSymbolAtLocation(id);
    if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    // A destructured dynamic import has its own local symbol: its type points back to the function.
    const viaType = checker.getTypeAtLocation(id).getSymbol()?.declarations ?? [];
    return [...(symbol?.declarations ?? []), ...viaType];
  };

  const memo = new Map<ts.Node, boolean>();
  const walk = (root: ts.Node, seen: Set<ts.Node>): boolean => {
    const known = memo.get(root);
    if (known !== undefined) return known;
    seen.add(root);
    let found = false;
    const visit = (node: ts.Node) => {
      if (found || ts.isTypeNode(node)) return;
      if (ts.isIdentifier(node)) {
        for (const d of declarationsOf(node)) {
          const file = d.getSourceFile().fileName;
          const name = (d as ts.NamedDeclaration).name?.getText();
          if (name && SINKS.has(name) && SINK_FILES.test(file)) {
            found = true;
            return;
          }
          const value =
            ts.isFunctionLike(d) ||
            ts.isVariableDeclaration(d) ||
            ts.isPropertyAssignment(d) ||
            ts.isClassDeclaration(d);
          if (!value || file.includes("node_modules") || file.endsWith(".d.ts")) continue;
          if (!seen.has(d) && walk(d, seen)) {
            found = true;
            return;
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    ts.forEachChild(root, visit);
    // A «no» found inside a cycle is not final, so only «yes» is remembered.
    if (found) memo.set(root, true);
    return found;
  };

  const prop = (o: ts.ObjectLiteralExpression, key: string) =>
    o.properties.find((p) => p.name?.getText() === key);
  const collect = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const name = prop(node, "name");
      const body = prop(node, "run") ?? prop(node, "handler");
      if (name && body && ts.isPropertyAssignment(name) && ts.isStringLiteral(name.initializer))
        reaches.set(name.initializer.text, walk(body, new Set()));
    }
    ts.forEachChild(node, collect);
  };
  for (const f of files) collect(program.getSourceFile(f)!);
}, 120_000);

/** What MCP really runs: registry reads (a write only queues a pending action) and the server's own tools. */
const registry = new Set(TOOLS.map((t) => t.name));
const run = () => [
  ...TOOLS.filter((t) => t.kind === "read").map((t) => t.name),
  ...mcp.tools.map((t) => t.name).filter((n) => !registry.has(n)),
];

describe("MCP tools that call a model (D8)", () => {
  it("every tool MCP runs was analysed", () => {
    expect(run().filter((n) => !reaches.has(n))).toEqual([]);
    expect(agentMcpTools.length).toBe(TOOLS.length);
  });

  it("the walk does find the AI: the write tools that call a model are seen", () => {
    for (const n of [
      "draft_artifact",
      "review_call",
      "listening_coaching",
      "prepare_meeting_brief",
    ])
      expect(reaches.get(n), n).toBe(true);
    expect(reaches.get("list_accounts")).toBe(false);
  });

  it("the ones MCP runs and that reach a model are exactly MCP_AI_TOOLS", () => {
    expect(
      run()
        .filter((n) => reaches.get(n))
        .sort(),
    ).toEqual([...MCP_AI_TOOLS].sort());
  });

  it("a tool that reaches a model and does not run by MCP is a write: MCP only queues it", () => {
    for (const [name, ai] of reaches) {
      if (!ai || MCP_AI_TOOLS.includes(name)) continue;
      expect(TOOLS.find((t) => t.name === name)?.kind, name).toBe("write");
    }
  });
});
