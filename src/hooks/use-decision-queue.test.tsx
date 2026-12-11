// S9 · CA6 (specs/cola-unica): the queue asks again every 30 s where it is live, and when the person comes back.
import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/decision-queue-data", () => ({ loadDecisionQueue: h.load }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "u1" }, roles: ["owner"], currentOrg: { org_id: "o1" } } }),
}));

import { useDecisionQueue } from "@/hooks/use-decision-queue";

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const mount = async (live: boolean) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  renderHook(() => useDecisionQueue({ live }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  client.mount(); // what makes the cache hear about the focus
  await tick(10);
};
const refocus = async () => {
  act(() => focusManager.setFocused(false));
  act(() => focusManager.setFocused(true));
  await tick(10);
};

beforeEach(() => {
  vi.useFakeTimers();
  focusManager.setFocused(true);
  h.load.mockReset().mockResolvedValue({ items: [], asked: [], failed: [] });
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

describe("how often the queue asks", () => {
  it("live: again at 30 s, not before", async () => {
    await mount(true);
    expect(h.load).toHaveBeenCalledTimes(1);
    await tick(29_000);
    expect(h.load).toHaveBeenCalledTimes(1);
    await tick(1_100);
    expect(h.load).toHaveBeenCalledTimes(2);
  });

  it("not live (a count elsewhere): no timer", async () => {
    await mount(false);
    await tick(61_000);
    expect(h.load).toHaveBeenCalledTimes(1);
  });

  it("coming back to the tab asks again even if the data is fresh", async () => {
    await mount(false);
    await refocus();
    expect(h.load).toHaveBeenCalledTimes(2);
  });
});
