// @vitest-environment node
// G-006: the data step of a custom play says why it cannot run, and an automatic run is logged as such.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";
import type { Db } from "@/lib/org-data";
import { BUDGET_UNREADABLE } from "@/lib/orchestrator/planner";

const apollo = vi.hoisted(() => ({ findPeople: vi.fn(), enrichAccount: vi.fn() }));
vi.mock("@/lib/apollo-gateway", () => apollo);
vi.mock("./sources.server", () => ({
  runtimeServices: () => ["apollo"],
  readStepSource: vi.fn(),
}));

import { createExecutionPorts } from "./adapters.server";

const run = (source: "people" | "company", fail?: Fail) => {
  const { db } = fakeDb(
    {
      accounts: [{ id: "acc-1", org_id: "o1", name: "Cuenta", domain: "example.invalid" }],
      custom_play_steps: [
        {
          org_id: "o1",
          run_id: "run",
          step_number: 1,
          status: "committed",
          payload: {
            signals: [{ title: "Aviso", url: "https://example.invalid/n", snippet: "" }],
            evidence: [],
            costs: [],
          },
        },
      ],
    },
    { fail },
  );
  const raw = db as unknown as Record<string, unknown>;
  raw.rpc = async () => ({ data: true, error: null });
  return createExecutionPorts(raw as unknown as Db, "lease").runStep({
    orgId: "o1",
    playId: "play",
    runId: "run",
    userId: "u1",
    trigger: "automatic",
    now: new Date("2026-12-10T12:00:00Z"),
    step: { n: 2, source, question: "Quién", returns: [] },
  } as never);
};

beforeEach(() => {
  apollo.findPeople.mockReset().mockResolvedValue([]);
  apollo.enrichAccount.mockReset().mockResolvedValue({});
});

describe("custom play data step", () => {
  it("an unreadable spend is reported as such, and nothing is paid", async () => {
    await expect(
      run("people", (o) => (o.table === "integration_usage" ? { message: "no" } : null)),
    ).rejects.toThrow(BUDGET_UNREADABLE);
    expect(apollo.findPeople).not.toHaveBeenCalled();
  });

  it("an automatic run reaches Apollo as automatic", async () => {
    await run("people").catch(() => {});
    expect(apollo.findPeople).toHaveBeenCalledWith(expect.anything(), {
      accountId: "acc-1",
      trigger: "automatic",
    });
    await run("company").catch(() => {});
    expect(apollo.enrichAccount).toHaveBeenCalledWith(expect.anything(), "acc-1", "automatic");
  });
});
