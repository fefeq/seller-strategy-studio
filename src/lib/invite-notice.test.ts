import { describe, expect, it } from "vitest";
import { joinedNotices } from "./invite-notice";

// specs/tanda-flujos-menores CA8 (P-059): accepting an invitation says which company you joined and with what role.
const rows = [
  { org_id: "o1", role: "owner", created_at: "2026-01-01T00:00:00Z", name: "Antigua" },
  { org_id: "o2", role: "sales_leader", created_at: "2026-12-12T10:00:00Z", name: "Acme" },
  { org_id: "o3", role: "ae", created_at: "2026-12-12T10:00:01Z", name: "Beta" },
];

describe("joinedNotices", () => {
  it("takes the n newest memberships", () => {
    expect(joinedNotices(rows, 1)).toEqual([
      { orgId: "o3", name: "Beta", text: "Te uniste a Beta como Account Executive." },
    ]);
    expect(joinedNotices(rows, 2).map((n) => n.orgId)).toEqual(["o3", "o2"]);
  });
  it("says nothing without a positive count or a usable number", () => {
    expect(joinedNotices(rows, 0)).toEqual([]);
    expect(joinedNotices(rows, null)).toEqual([]);
    expect(joinedNotices(rows, "x")).toEqual([]);
  });
  it("uses the raw role when it is unknown", () => {
    expect(joinedNotices([{ ...rows[1]!, role: "raro" }], 1)[0]!.text).toBe(
      "Te uniste a Acme como raro.",
    );
  });
});
