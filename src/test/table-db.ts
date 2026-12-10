// A Supabase browser client for render tests: each table answers what the test put in `results`.
export type TableResult = { data: unknown; error: { message: string; code?: string } | null };

export function tableDb(results: Record<string, TableResult>) {
  const chain = (table: string): object =>
    new Proxy(
      {},
      {
        get: (_t, p) =>
          p === "then"
            ? (ok: (v: TableResult) => unknown, ko?: (e: unknown) => unknown) =>
                Promise.resolve(results[table] ?? { data: [], error: null }).then(ok, ko)
            : () => chain(table),
      },
    );
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    auth: {},
    from: (t: string) => chain(t),
    rpc: () => chain("rpc"),
    channel: () => channel,
    removeChannel: () => undefined,
  };
}
