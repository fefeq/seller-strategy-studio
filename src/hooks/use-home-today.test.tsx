// specs/ui-amigable D15 (R3, R4, R5): the reads behind the cards of Inicio ask the database only for what is the
// person's. A small fake Supabase applies the filters the hooks send (eq, in, is, gte, order, limit, head count), so a
// hook that reads the company and filters afterwards would fail. Fictional data only.
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, calls: [] as string[] }));

vi.mock("@/integrations/supabase/client", () => {
  const get = (r: Row, col: string): unknown =>
    col.split(".").reduce<unknown>((v, k) => (v as Row | null)?.[k], r);
  function query(table: string) {
    let rows = [...(h.tables[table] ?? [])];
    let head = false;
    const log: string[] = [table];
    const q = {
      select: (_cols: string, o?: { count?: string; head?: boolean }) => {
        head = !!o?.head;
        log.push(`select${head ? ":head" : ""}`);
        return q;
      },
      eq: (c: string, v: unknown) => {
        log.push(`eq:${c}`);
        rows = rows.filter((r) => get(r, c) === v);
        return q;
      },
      in: (c: string, v: unknown[]) => {
        log.push(`in:${c}`);
        rows = rows.filter((r) => v.includes(get(r, c)));
        return q;
      },
      is: (c: string, v: unknown) => {
        log.push(`is:${c}`);
        rows = rows.filter((r) => (get(r, c) ?? null) === v);
        return q;
      },
      gte: (c: string, v: string) => {
        rows = rows.filter((r) => String(get(r, c)) >= v);
        return q;
      },
      order: (c: string) => {
        rows.sort((a, b) => String(get(a, c)).localeCompare(String(get(b, c))));
        return q;
      },
      limit: (n: number) => {
        log.push(`limit:${n}`);
        rows = rows.slice(0, n);
        return q;
      },
      then: (f: (v: unknown) => unknown) => {
        h.calls.push(log.join(" "));
        return Promise.resolve(
          head ? { data: null, count: rows.length, error: null } : { data: rows, error: null },
        ).then(f);
      },
    };
    return q;
  }
  return { supabase: { from: (t: string) => query(t) } };
});
vi.mock("@/hooks/use-me", () => ({
  useMe: () => ({ data: { user: { id: "me" }, roles: ["ae"], currentOrg: { org_id: "o1" } } }),
}));

import { useLeadsToQualify, useNextMeeting } from "./use-home-today";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);
const soon = (h: number) => new Date(Date.now() + h * 36e5).toISOString();

describe("useNextMeeting (R3)", () => {
  it("six meetings of other people come first; the read still finds the person's own", async () => {
    const theirs = { owner_id: "other" };
    h.tables.meetings = [
      ...[1, 2, 3, 4, 5, 6].map((n) => ({
        id: `x${n}`,
        title: `Ajena ${n}`,
        scheduled_at: soon(n),
        account_id: null,
        deal_id: `dx${n}`,
        created_by: "other",
        deals: theirs,
      })),
      {
        id: "own-deal",
        title: "En mi deal",
        scheduled_at: soon(30),
        account_id: null,
        deal_id: "d1",
        created_by: "other",
        deals: { owner_id: "me" },
      },
      {
        id: "mine",
        title: "Creada por mí",
        scheduled_at: soon(20),
        account_id: "a1",
        deal_id: null,
        created_by: "me",
        deals: null,
      },
    ];
    h.calls = [];
    const { result } = renderHook(() => useNextMeeting(true), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toMatchObject({ id: "mine", title: "Creada por mí" });
    // Both reads are filtered in the database: by author, and by the deal's owner.
    expect(h.calls.some((c) => c.includes("eq:created_by"))).toBe(true);
    expect(h.calls.some((c) => c.includes("eq:deals.owner_id"))).toBe(true);
  });

  it("with only a meeting on their deal, that one; with none, null", async () => {
    h.tables.meetings = [
      {
        id: "own-deal",
        title: "En mi deal",
        scheduled_at: soon(3),
        account_id: null,
        deal_id: "d1",
        created_by: "other",
        deals: { owner_id: "me" },
      },
    ];
    const a = renderHook(() => useNextMeeting(true), { wrapper });
    await waitFor(() => expect(a.result.current.data).toBeDefined());
    expect(a.result.current.data).toMatchObject({ id: "own-deal" });
    h.tables.meetings = [];
    const b = renderHook(() => useNextMeeting(true), { wrapper });
    await waitFor(() => expect(b.result.current.isSuccess).toBe(true));
    expect(b.result.current.data).toBeNull();
  });
});

describe("useLeadsToQualify (R4, R5)", () => {
  it("counts with head only their own open leads without qualification; unowned ones are not theirs", async () => {
    h.tables.leads = [
      ...[1, 2, 3].map((n) => ({ id: `l${n}`, owner_id: "me", stage: "new", qualification: null })),
      { id: "q", owner_id: "me", stage: "new", qualification: { fit: 3 } },
      { id: "none", owner_id: null, stage: "new", qualification: null },
      { id: "other", owner_id: "other", stage: "new", qualification: null },
      { id: "lost", owner_id: "me", stage: "disqualified", qualification: null },
    ];
    h.calls = [];
    const { result } = renderHook(() => useLeadsToQualify(true), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data).toBe(3);
    expect(h.calls).toEqual(["leads select:head eq:owner_id in:stage is:qualification"]);
  });
  it("off for anyone who is not an SDR: nothing is read", () => {
    h.calls = [];
    renderHook(() => useLeadsToQualify(false), { wrapper });
    expect(h.calls).toEqual([]);
  });
});
