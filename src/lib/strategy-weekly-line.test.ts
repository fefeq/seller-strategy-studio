// specs/bucle-visible D10, S3 [OLI]: what the line of Inicio says, and that only Owner and Sales Leader get one.
import { describe, expect, it, vi } from "vitest";
import { weekLine, NO_PROPOSALS } from "@/lib/strategy-weekly";

vi.mock("@tanstack/react-start", () => {
  const chain: object = new Proxy(() => chain, { get: () => () => chain, apply: () => chain });
  return { createServerFn: () => chain };
});
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/memory.server", () => ({ rememberDecision: vi.fn() }));
import { strategyWeekLineCore } from "@/lib/strategy-weekly.functions";
import type { Db } from "@/lib/org-data";

const p = (id: string) => ({ id, title: `Propuesta ${id}` });

describe("weekLine (D10)", () => {
  it("proposals: the first one with its deep link, one line of «Esto pasó» and how many more", () => {
    expect(
      weekLine({ status: "fresh", happened: ["a", "b"], proposals: [p("1"), p("2"), p("3")] }),
    ).toEqual({
      kind: "proposals",
      happened: ["a"],
      first: { key: "s:1", link: "/inbox?item=s%3A1", title: "Propuesta 1" },
      more: 2,
    });
  });
  it.each([
    ["fresh", NO_PROPOSALS],
    ["paused_cap", "La revisión de estrategia espera: se llegó al tope de IA."],
    ["paused_unread", "La revisión de estrategia espera: no pude leer el gasto de IA."],
    ["reused", "Sin datos nuevos desde la última revisión: nada que proponer."],
    ["not_run", "La revisión de estrategia no corrió esta semana."],
  ] as const)("without proposals, %s says why", (status, text) => {
    expect(weekLine({ status, happened: [], proposals: [] })).toEqual({
      kind: "status",
      status,
      text,
    });
  });
  it("before the review settled this week there is no line", () => {
    expect(weekLine({ status: null, happened: [], proposals: [] })).toBeNull();
  });
});

describe("strategyWeekLineCore (S3)", () => {
  const admin = {} as Db;
  const line = { kind: "status", status: "fresh", text: NO_PROPOSALS } as const;
  it.each([["ae"], ["sdr"], ["deal_desk"], ["marketing"]])(
    "%s gets nothing and the privileged client is never read",
    async (role) => {
      const load = vi.fn(async () => line);
      expect(await strategyWeekLineCore({ orgId: "o", roles: [role] }, admin, load)).toBeNull();
      expect(load).not.toHaveBeenCalled();
    },
  );
  it("Owner and Sales Leader get it, scoped to the company of the session", async () => {
    const load = vi.fn(async () => line);
    expect(await strategyWeekLineCore({ orgId: "o", roles: ["owner"] }, admin, load)).toEqual({
      ...line,
      owner: true,
    });
    expect(
      await strategyWeekLineCore({ orgId: "o", roles: ["sales_leader"] }, admin, load),
    ).toEqual({
      ...line,
      owner: false,
    });
    expect(load).toHaveBeenCalledWith(admin, "o");
  });
});
