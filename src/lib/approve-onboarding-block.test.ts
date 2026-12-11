// specs/onboarding-v2 · CA3: approving a block from the chat only marks it approved when every point was saved.
// A recording fake database and a fake tool runner; fictitious data.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ToolCtx } from "@/lib/agent/tool-kit";

const mocks = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("@/lib/agent/tools", () => ({ executeTool: mocks.run }));
vi.mock("@/lib/org-data", () => ({
  loadSetupData: async () => ({
    positioning: null,
    segments: [],
    quotas: [],
    quarter: "2026-Q4",
    currency: "EUR",
  }),
}));

import { ONBOARDING_CHAT_TOOLS } from "@/lib/agent/tools/onboarding-chat";

const segment = (name: string) => ({ name, motion: "plg", win_rate_target: 20 });

function context() {
  const updates: unknown[] = [];
  const session = {
    proposal: {
      positioning: {},
      segments: [segment("Uno"), segment("Dos")],
      icps: [],
      pillars: [],
      target_accounts: [],
    },
    block_status: {},
    step: "blocks",
  };
  const db = {
    from: (table: string) => {
      let writing = false;
      const q = {
        select: () => q,
        eq: () => q,
        update: (patch: unknown) => {
          writing = true;
          updates.push(patch);
          return q;
        },
        maybeSingle: async () => ({ data: session, error: null }),
        then: (resolve: (r: unknown) => void) =>
          resolve({ data: writing || table === "segments" ? [] : null, error: null }),
      };
      return q;
    },
  };
  // A recording fake implements only the operations the tool uses.
  const c = { db, orgId: "org-a", userId: "user-a", currency: "EUR" } as unknown as ToolCtx;
  return { c, updates };
}

const tool = ONBOARDING_CHAT_TOOLS.find((t) => t.name === "approve_onboarding_block")!;
const approve = (c: ToolCtx) => tool.run(c, { block: "segments" });

beforeEach(() => {
  mocks.run.mockReset().mockResolvedValue({ id: "s1" });
});

describe("approve_onboarding_block", () => {
  it("marks the block approved when everything was saved", async () => {
    const f = context();
    await expect(approve(f.c)).resolves.toMatchObject({ guardados: 2 });
    expect(f.updates).toHaveLength(1);
  });

  it("nothing saved: an error and the block stays pending", async () => {
    mocks.run.mockRejectedValue(new Error("sin permiso"));
    const f = context();
    await expect(approve(f.c)).rejects.toThrow(/sigue pendiente.*sin permiso/s);
    expect(f.updates).toEqual([]);
  });

  it("some saved and some failed: an error that says both, and the block stays pending", async () => {
    mocks.run.mockResolvedValueOnce({ id: "s1" }).mockRejectedValueOnce(new Error("sin permiso"));
    const f = context();
    await expect(approve(f.c)).rejects.toThrow(/1 guardado.*Dos \(seg1\): sin permiso/s);
    expect(f.updates).toEqual([]);
  });
});
