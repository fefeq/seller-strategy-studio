// The usage every AI call must declare, over an in-memory ledger, for tests that are not about spend.
import { fakeDb } from "@/test/fake-db";
import type { AiUsage } from "@/lib/ai-usage";

export const aiUsage = (): AiUsage => ({
  db: fakeDb().db,
  orgId: "o1",
  userId: "u1",
  trigger: "manual",
  need: "test",
});
