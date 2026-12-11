// Minimal in-memory stand-in for the Supabase query builder, shared by the spending tests (G-001..G-007).
// Mirrors the backend's 1000-row default so a bare select shows the truncation a real one would.
type Row = Record<string, unknown>;
export type FakeOp = { table: string; op: string; payload?: unknown };
type Err = { message: string; code?: string };
export type Fail = (op: FakeOp) => Err | null | undefined;

export function fakeDb(
  seed: Record<string, Row[]> = {},
  opts: { fail?: Fail; unique?: Record<string, string[]> } = {},
) {
  const tables: Record<string, Row[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [k, v.map((r) => ({ ...r }))]),
  );
  const log: FakeOp[] = [];
  let serial = 0;

  // «col->a->>b»: a JSON path, as PostgREST reads it.
  const val = (r: Row, col: string): unknown => {
    const parts = col.split(/->>?/);
    let v: unknown = r[parts[0]!];
    for (const k of parts.slice(1))
      v = v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined;
    return v;
  };

  function from(table: string) {
    const rows = (tables[table] ??= []);
    const filters: ((r: Row) => boolean)[] = [];
    let op = "select";
    let payload: unknown;
    let conflict: string[] = [];
    let ignoreDuplicates = false;
    let range: [number, number] | null = null;
    let max = 1000;
    const order: { column: string; asc: boolean }[] = [];
    let single = false;

    function run() {
      const entry = { table, op, payload };
      log.push(entry);
      const failed = opts.fail?.(entry);
      if (failed) return { data: null, error: failed };
      const list = (Array.isArray(payload) ? payload : [payload]) as Row[];
      let out: Row[];
      if (op === "insert" || op === "upsert") {
        out = [];
        const keys = op === "upsert" ? conflict : (opts.unique?.[table] ?? []);
        for (const p of list) {
          const dup = keys.length ? rows.find((r) => keys.every((k) => r[k] === p[k])) : undefined;
          if (dup && op === "insert")
            return { data: null, error: { message: "duplicate key", code: "23505" } };
          if (dup) {
            if (!ignoreDuplicates) Object.assign(dup, p);
            out.push(dup);
          } else {
            const row = { id: `${table}-${++serial}`, ...p };
            rows.push(row);
            out.push(row);
          }
        }
      } else {
        out = rows.filter((r) => filters.every((f) => f(r)));
        for (const o of [...order].reverse())
          out.sort(
            (a, b) => (String(a[o.column]) < String(b[o.column]) ? -1 : 1) * (o.asc ? 1 : -1),
          );
        if (op === "update") for (const r of out) Object.assign(r, payload as Row);
        else if (op === "delete") for (const r of out) rows.splice(rows.indexOf(r), 1);
        else
          out = range
            ? out.slice(range[0], Math.min(range[1] + 1, range[0] + 1000))
            : out.slice(0, max);
      }
      const data = out.map((r) => ({ ...r }));
      return { data: single ? (data[0] ?? null) : data, error: null };
    }

    const q: Record<string, unknown> = {};
    const chain = (fn: (...a: never[]) => void) =>
      ((...a: never[]) => {
        fn(...a);
        return q;
      }) as unknown;
    Object.assign(q, {
      select: chain(() => {}),
      insert: chain((p: never) => {
        op = "insert";
        payload = p;
      }),
      upsert: chain((p: never, o?: never) => {
        op = "upsert";
        payload = p;
        const u = o as unknown as { onConflict?: string; ignoreDuplicates?: boolean } | undefined;
        conflict = u?.onConflict?.split(",") ?? [];
        ignoreDuplicates = !!u?.ignoreDuplicates;
      }),
      update: chain((p: never) => {
        op = "update";
        payload = p;
      }),
      delete: chain(() => {
        op = "delete";
      }),
      eq: chain((k: never, v: never) => filters.push((r) => r[k] === v)),
      in: chain((k: never, v: never) => filters.push((r) => (v as unknown[]).includes(r[k]))),
      is: chain((k: never, v: never) => filters.push((r) => (val(r, k) ?? null) === v)),
      not: chain((k: never) => filters.push((r) => (r[k] ?? null) !== null)),
      gte: chain((k: never, v: never) => filters.push((r) => String(r[k]) >= String(v))),
      gt: chain((k: never, v: never) => filters.push((r) => String(r[k]) > String(v))),
      lte: chain((k: never, v: never) => filters.push((r) => String(r[k]) <= String(v))),
      lt: chain((k: never, v: never) =>
        filters.push((r) => r[k] != null && String(r[k]) < String(v)),
      ),
      like: chain((k: never, v: never) => {
        const re = new RegExp(
          `^${String(v)
            .replace(/\\_/g, "\uE000")
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/%/g, ".*")
            .replace(/_/g, ".")
            .replace(/\uE000/g, "_")}$`,
        );
        filters.push((r) => re.test(String(r[k] ?? "")));
      }),
      // Only «column.op.value» terms joined by commas, with op is (null), eq or lt: what the lease queries use.
      or: chain((expr: never) => {
        const terms = String(expr)
          .split(",")
          .map((t) => {
            const [col, op, ...rest] = t.split(".");
            return { col: col!, op: op!, value: rest.join(".") };
          });
        filters.push((r) =>
          terms.some((t) =>
            t.op === "is"
              ? (val(r, t.col) ?? null) === null
              : t.op === "eq"
                ? String(val(r, t.col)) === t.value
                : t.op === "lt"
                  ? r[t.col] != null && String(r[t.col]) < t.value
                  : false,
          ),
        );
      }),
      ilike: chain((k: never, v: never) => {
        const needle = String(v).replace(/[%\\]/g, "").toLowerCase();
        filters.push((r) =>
          String(r[k] ?? "")
            .toLowerCase()
            .includes(needle),
        );
      }),
      order: chain((column: never, o?: never) =>
        order.push({
          column,
          asc: (o as unknown as { ascending?: boolean } | undefined)?.ascending !== false,
        }),
      ),
      range: chain((a: never, b: never) => {
        range = [a, b];
      }),
      limit: chain((n: never) => {
        max = Math.min(n, 1000);
      }),
      maybeSingle: chain(() => {
        single = true;
      }),
      single: chain(() => {
        single = true;
      }),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve().then(run).then(resolve, reject),
    });
    return q;
  }
  return { db: { from } as never, tables, log };
}
