// specs/bucle-visible S8, ronda 2 (R7, R8): what a change may touch, read per table, typed; a failed read is logged safely.
import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { loadCurrentValues } from "@/lib/strategy-review-load";

describe("loadCurrentValues", () => {
  it("only the writable fields of this company", async () => {
    const w = fakeDb({
      segments: [
        { id: "s1", org_id: "o", name: "Mid", win_rate_target: 25, secret_col: "x" },
        { id: "s2", org_id: "other", name: "Ajeno", win_rate_target: 10 },
      ],
      positioning: [],
      icp_profiles: [],
      products: [],
    });
    const m = await loadCurrentValues(w.db, "o");
    expect(m.has("segments:s2")).toBe(false);
    const s1 = m.get("segments:s1")!;
    expect(s1.win_rate_target).toBe(25);
    expect(s1).not.toHaveProperty("secret_col");
    expect(s1).not.toHaveProperty("org_id");
  });
  it("R8: a table that cannot be read is logged without its text and the others still load", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const w = fakeDb(
      {
        segments: [{ id: "s1", org_id: "o", name: "Mid" }],
        products: [],
        icp_profiles: [],
        positioning: [],
      },
      {
        fail: (op) =>
          op.table === "products" ? { message: "permission denied secreto", code: "42501" } : null,
      },
    );
    const m = await loadCurrentValues(w.db, "o");
    expect(m.has("segments:s1")).toBe(true);
    expect(err).toHaveBeenCalled();
    expect(JSON.stringify(err.mock.calls)).not.toContain("secreto");
    err.mockRestore();
  });
});
