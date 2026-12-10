// G-005, N2: the other spend summaries (daily email, connections, agent) keep estimates apart and read the
// whole month.
// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { autoWork, type AutoWorkInput } from "@/lib/briefing";
import { SERVICES, monthUsage } from "@/lib/connections";

const at = "2026-12-10T08:00:00Z";
const row = (cost: number | null, cost_kind: string, currency = "EUR") => ({
  trigger: "automatic",
  need: null,
  cost,
  cost_kind,
  currency,
  created_at: at,
});
const money = (n: number, currency: string) => `${n.toFixed(2)} ${currency}`;
const said = (usage: AutoWorkInput["usage"]) =>
  autoWork(
    {
      since: "2026-12-09T00:00:00Z",
      usage,
      leads: [],
      memories: [],
      signals: [],
      suggestions: [],
      jobs: [],
    },
    money,
  ).map((i) => i.text);

describe("«Lo que hice solo»", () => {
  it("never adds an estimate or another currency to the real spend", () => {
    expect(
      said([
        row(0.1, "measured"),
        row(0.2, "estimate"),
        row(0.3, "measured", "USD"),
        row(null, "unknown"),
      ]),
    ).toEqual(["Gasto automático en servicios: 0.10 EUR + 0.30 USD · aprox. 0.20 EUR."]);
  });

  it("estimates alone are said as approximate", () => {
    expect(said([row(0.2, "estimate")])).toEqual([
      "Gasto automático en servicios: aprox. 0.20 EUR.",
    ]);
  });

  it("a row that does not say what it is gets no amount", () => {
    expect(said([{ trigger: "automatic", need: null, cost: 0.2, created_at: at }])).toEqual([]);
  });
});

describe("connection usage", () => {
  it("keeps estimates apart", () => {
    const u = monthUsage(
      [row(0.1, "measured"), row(0.2, "estimate"), row(null, "unknown")].map((r) => ({
        ...r,
        service: "apollo",
      })),
      SERVICES.find((s) => s.id === "apollo")!,
      new Date(at),
    );
    expect(u).toEqual({ uses: 3, byCurrency: { EUR: 0.1 }, estimates: { EUR: 0.2 }, unknown: 1 });
  });
});

describe("the whole month is read", () => {
  it.each([
    "src/components/briefing.tsx",
    "src/lib/daily-email.server.ts",
    "src/lib/connections.functions.ts",
    "src/lib/agent/tools/parity.ts",
  ])("%s pages integration_usage and asks for the kind of cost", (file) => {
    const code = readFileSync(file, "utf8");
    const from = code.indexOf('.from("integration_usage")');
    const query = code.slice(code.lastIndexOf("fetchAll", from), code.indexOf(".range(", from) + 8);
    expect(code.slice(from - 200, from)).toContain("fetchAll");
    expect(query).toContain("cost_kind");
    expect(query).not.toContain(".limit(");
  });
});
