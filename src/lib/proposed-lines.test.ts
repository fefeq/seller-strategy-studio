// specs/onboarding-v3 D12–D13, CA13–CA14 (P2, P3, P7): proposed lines and the line of each proposed segment.
// Figures modelled on the Postin report (informe-postin.md); fictitious ids.
import { describe, expect, it } from "vitest";
import {
  lineForSegment,
  pendingLines,
  proposedLines,
  segmentLineLabel,
  withSegmentLines,
} from "./proposed-lines";
import type { ProposedLine } from "./setup-extraction";

const individual: ProposedLine = {
  name: "Planes individuales",
  model: "b2b",
  acv: 468,
  friction: "self_serve",
  stage: "early",
  source: "Web · precios",
};
const agency: ProposedLine = {
  name: "Agencia y empresa",
  model: "b2b",
  acv: 2380,
  friction: "committee",
  stage: "early",
  source: "Web · precios",
};
const lines = [
  { id: "ind", acv: 468, model: "b2b", friction: "self_serve" },
  { id: "age", acv: 2380, model: "b2b", friction: "committee" },
];

describe("proposedLines (D12)", () => {
  it("keeps up to four valid lines with their source; the ticket only when the source gives it (P7)", () => {
    const out = proposedLines({
      business_lines: [
        individual,
        { ...agency, acv: 0 },
        { ...agency, name: "agencia y EMPRESA" },
        { ...individual, name: "Mala", model: "b2x" as never },
        { ...individual, name: "C" },
        { ...individual, name: "D" },
        { ...individual, name: "E" },
      ],
    });
    expect(out.map((l) => l.name)).toEqual(["Planes individuales", "Agencia y empresa", "C", "D"]);
    expect(out[1]!.acv).toBeNull();
    expect(out[0]!.source).toBe("Web · precios");
  });
  it("an older proposal or none: no lines, so the step starts empty (CA13)", () => {
    expect(proposedLines({})).toEqual([]);
    expect(proposedLines(null)).toEqual([]);
  });
  it("lines already saved or discarded are no longer pending", () => {
    expect(
      pendingLines([individual, agency], [{ name: "planes individuales" }], []).map((l) => l.name),
    ).toEqual(["Agencia y empresa"]);
    expect(pendingLines([individual, agency], [], ["Agencia y empresa"])).toEqual([individual]);
  });
});

describe("lineForSegment (D13, CA14)", () => {
  it("each Postin segment falls in the line whose ticket its ACV range contains", () => {
    expect(lineForSegment({ acv_min: 90, acv_max: 468, motion: "plg" }, lines)).toBe("ind");
    expect(lineForSegment({ acv_min: 2380, acv_max: 14280, motion: "inside" }, lines)).toBe("age");
  });
  it("a segment that fits no line stays without a line, never the primary in silence (P3)", () => {
    expect(lineForSegment({ acv_min: 600, acv_max: 1800, motion: "inside" }, lines)).toBeNull();
    expect(lineForSegment({ acv_min: null, acv_max: null }, lines)).toBeNull();
    expect(lineForSegment({ acv_min: 100, acv_max: 500 }, [])).toBeNull();
  });
  it("the sales model must match the line's adoption; with several fits, the closest to the middle wins", () => {
    expect(lineForSegment({ acv_min: 400, acv_max: 3000, motion: "field" }, lines)).toBe("age");
    expect(lineForSegment({ acv_min: 400, acv_max: 3000, motion: "plg" }, lines)).toBe("ind");
    expect(lineForSegment({ acv_min: 400, acv_max: 3000, motion: "inside" }, lines)).toBe("age");
    expect(lineForSegment({ acv_min: "90", acv_max: "500", motion: "plg" }, lines)).toBe("ind");
  });
  it("adds the line (or an explicit null) to every proposed segment and leaves other items alone", () => {
    const items: { tool: string; args: Record<string, unknown> }[] = [
      {
        tool: "upsert_segment",
        args: { name: "Autónomos", acv_min: 90, acv_max: 468, motion: "plg" },
      },
      {
        tool: "upsert_segment",
        args: { name: "Raro", acv_min: 600, acv_max: 900, motion: "inside" },
      },
      { tool: "create_icp", args: { name: "Agencias" } },
    ];
    const out = withSegmentLines(items, lines);
    expect(out[0]!.args.business_line_id).toBe("ind");
    expect(out[1]!.args.business_line_id).toBeNull();
    expect(out[2]!.args).toEqual({ name: "Agencias" });
    expect(withSegmentLines(items, [])).toBe(items);
    // an existing segment keeps the line a person gave it
    const existing = [
      { tool: "upsert_segment", args: { segment_id: "s1", acv_min: 90, acv_max: 468 } },
    ];
    expect(withSegmentLines(existing, lines)[0]!.args).not.toHaveProperty("business_line_id");
  });
  it("labels the assignment for the review", () => {
    const named = [{ id: "ind", name: "Planes individuales", position: 0 }];
    expect(segmentLineLabel("ind", named)).toBe("Línea: Planes individuales");
    expect(segmentLineLabel(null, named)).toBe("Sin línea");
  });
});
