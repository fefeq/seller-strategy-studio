// specs/onboarding-v3 D14, CA15 (P4): ICP example accounts are examples, never accounts or real domains.
import { describe, expect, it } from "vitest";
import { icpExamples, readIcpExamples } from "./icp-examples";
import { proposalItems, type SetupProposal } from "./setup-extraction";

const proposal = (over: Partial<SetupProposal>): SetupProposal => ({
  summary: "",
  currency: null,
  positioning: {},
  segments: [],
  icps: [],
  pillars: [],
  target_accounts: [],
  questions: [],
  ...over,
});

describe("icpExamples", () => {
  it("keeps name and reason, drops the domain, dedupes and caps at ten", () => {
    const out = icpExamples([
      { name: "Agencia de contenidos B2B", domain: "cyberclick.es", why: "Publica a diario" },
      { name: "agencia de contenidos b2b", domain: "x.com" },
      ...Array.from({ length: 12 }, (_, i) => ({ name: `Consultora ${i}` })),
    ]);
    expect(out[0]).toEqual({ name: "Agencia de contenidos B2B", why: "Publica a diario" });
    expect(JSON.stringify(out)).not.toContain("cyberclick.es");
    expect(out).toHaveLength(10);
    expect(readIcpExamples(null)).toEqual([]);
    expect(readIcpExamples({ a: 1 } as never)).toEqual([]);
  });
});

describe("approving the ICP block never creates accounts (CA15)", () => {
  it("the example accounts go into the first ICP, without domains, and no create_account item exists", () => {
    const items = proposalItems(
      proposal({
        icps: [
          {
            name: "Agencias",
            industries: null,
            company_size: null,
            geography: null,
            why_fit: null,
            anti_icp: null,
          },
          {
            name: "Consultores",
            industries: null,
            company_size: null,
            geography: null,
            why_fit: null,
            anti_icp: null,
          },
        ],
        target_accounts: [
          { name: "Cyberclick", domain: "cyberclick.es", why: "Agencia que publica para clientes" },
          { name: "Paradigma", domain: "paradigma.com", why: null },
        ],
      }),
      [],
      null,
    );
    expect(items.some((i) => i.tool === "create_account")).toBe(false);
    const icp = items.find((i) => i.tool === "create_icp" && i.label === "Agencias")!;
    expect(icp.args.example_accounts).toEqual([
      { name: "Cyberclick", why: "Agencia que publica para clientes" },
      { name: "Paradigma", why: null },
    ]);
    expect(JSON.stringify(items)).not.toMatch(/cyberclick\.es|paradigma\.com/);
    expect(items.find((i) => i.label === "Consultores")!.args).not.toHaveProperty(
      "example_accounts",
    );
  });
  it("without an ICP the examples are not saved anywhere", () => {
    const items = proposalItems(
      proposal({ target_accounts: [{ name: "Cyberclick", domain: "cyberclick.es", why: null }] }),
      [],
      null,
    );
    expect(items).toEqual([]);
  });
});
