// specs/ui-amigable capa 4 (CA4, E-4.2, E-4.3): the pure rules of the pills of Cuentas. Fictional data.
import { describe, expect, it } from "vitest";
import {
  ACCOUNT_FILTERS,
  accountFilterCounts,
  defaultAccountFilter,
  matchesAccountFilter,
  readAccountFilter,
  sortAccounts,
} from "./account-filters";

const acc = (name: string, over: Partial<Parameters<typeof matchesAccountFilter>[0]> = {}) => ({
  name,
  owner_id: "other",
  health: "green",
  industry: "Software",
  size: "51-200",
  country: "ES",
  ...over,
});
const list = [
  acc("Norte SA", { owner_id: "me", health: "red" }),
  acc("Delta SRL", { health: "red", country: null }),
  acc("Kappa SA", { owner_id: "me", industry: null }),
  acc("Omega SA", { health: "yellow", owner_id: null }),
];

describe("readAccountFilter", () => {
  it("reads the four pills and nothing else", () => {
    expect(ACCOUNT_FILTERS).toEqual(["todas", "mias", "atencion", "sin-completar"]);
    for (const f of ACCOUNT_FILTERS) expect(readAccountFilter(f)).toBe(f);
    expect(readAccountFilter("otra")).toBeUndefined();
    expect(readAccountFilter(3)).toBeUndefined();
  });
});

describe("filters and counts", () => {
  it("«Necesitan atención» is red health only", () => {
    expect(
      list.filter((a) => matchesAccountFilter(a, "atencion", "me")).map((a) => a.name),
    ).toEqual(["Norte SA", "Delta SRL"]);
  });
  it("counts each pill over every account", () => {
    expect(accountFilterCounts(list, "me")).toEqual({
      todas: 4,
      mias: 2,
      atencion: 2,
      "sin-completar": 2,
    });
  });
  it("without a person nothing is «Mías»", () => {
    expect(accountFilterCounts(list, undefined).mias).toBe(0);
  });
});

describe("defaultAccountFilter (D6, D13)", () => {
  const mine = [{ owner_id: "me" }];
  const none = [{ owner_id: "other" }, { owner_id: null }];
  it("AE and SDR with their own accounts open «Mías»", () => {
    expect(defaultAccountFilter(["ae"], mine, "me")).toBe("mias");
    expect(defaultAccountFilter(["sdr"], mine, "me")).toBe("mias");
  });
  it("AE and SDR with no account of their own open «Todas»", () => {
    expect(defaultAccountFilter(["ae"], none, "me")).toBe("todas");
    expect(defaultAccountFilter(["sdr"], [], "me")).toBe("todas");
  });
  it("leaders open «Todas», also when they are AE too", () => {
    expect(defaultAccountFilter(["owner"], mine, "me")).toBe("todas");
    expect(defaultAccountFilter(["sales_leader", "ae"], mine, "me")).toBe("todas");
  });
  it("any other role opens «Todas»", () => {
    expect(defaultAccountFilter(["marketing"], mine, "me")).toBe("todas");
    expect(defaultAccountFilter([], mine, "me")).toBe("todas");
  });
});

describe("sortAccounts", () => {
  it("puts the ones that need attention first and keeps the given order inside each group", () => {
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    expect(sortAccounts(list, byName).map((a) => a.name)).toEqual([
      "Delta SRL",
      "Norte SA",
      "Kappa SA",
      "Omega SA",
    ]);
  });
});
