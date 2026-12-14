import { describe, expect, it } from "vitest";
import { homeFocus, homeScope, mergeInbox, taskPriority } from "./today-inbox";

const today = "2026-11-15";
const src = {
  tasks: [
    { id: "3", title: "Enviar propuesta", due_date: "2026-11-15", created_at: "2026-11-01" },
    { id: "4", title: "Sin fecha", due_date: null, created_at: "2026-11-01" },
  ],
};

describe("Hoy: what is attended, not decided (specs/cola-unica D10)", () => {
  it("lists tasks, urgent first, and nothing that waits for a yes or a no", () => {
    const m = mergeInbox({ ...src, replies: 2 }, today);
    expect(m.map((i) => i.kind)).toEqual(["tarea", "respuesta", "tarea"]);
    expect(m.map((i) => i.href)).not.toContain("/inbox");
    expect(m.map((i) => i.href)).not.toContain("/approvals");
  });
  it("only today's meetings, first and in time order, opening their account", () => {
    const m = mergeInbox(
      {
        ...src,
        meetings: [
          { id: "m2", title: "Demo B", scheduled_at: "2026-11-15T16:00:00Z", account_id: "b" },
          { id: "m1", title: "Demo A", scheduled_at: "2026-11-15T09:00:00Z", account_id: "a" },
          { id: "m0", title: "Ayer", scheduled_at: "2026-11-14T09:00:00Z", account_id: "c" },
        ],
      },
      today,
    );
    expect(m.slice(0, 2).map((i) => i.title)).toEqual(["Demo A", "Demo B"]);
    expect(m.filter((i) => i.kind === "reunion")).toHaveLength(2);
    expect(m[0]!.accountId).toBe("a");
  });
  it("replies add one row only with new replies", () => {
    expect(mergeInbox({ ...src, replies: 0 }, today).some((i) => i.kind === "respuesta")).toBe(
      false,
    );
    expect(mergeInbox(src, today).some((i) => i.kind === "respuesta")).toBe(false);
    const r = mergeInbox({ ...src, replies: 3 }, today).find((i) => i.kind === "respuesta")!;
    expect(r.title).toBe("3 respuestas nuevas de tus leads");
    expect(r.href).toBe("/replies");
  });
  it("task due today or overdue is urgent; no date is when you can", () => {
    expect(taskPriority("2026-11-10", today)).toBe(1);
    expect(taskPriority("2026-11-20", today)).toBe(2);
    expect(taskPriority(null, today)).toBe(3);
  });
});

describe("Ahora: one card in priority order", () => {
  it("onboarding, then strategy, then empty: never a suggestion (specs/cola-unica D18)", () => {
    expect(homeFocus({ onboardingPending: true, strategyPending: true })).toBe("onboarding");
    expect(homeFocus({ onboardingPending: false, strategyPending: true })).toBe("strategy");
    expect(homeFocus({ onboardingPending: false, strategyPending: false })).toBe("empty");
  });
});

describe("homeScope: the strip and the headline share the role scope", () => {
  const deals = [
    { stage: "demo", amount: 100, probability: 50, health: "red", owner_id: "me" },
    { stage: "demo", amount: 300, probability: 10, health: "green", owner_id: "other" },
    { stage: "won", amount: 900, probability: 100, health: "red", owner_id: "me" },
    { stage: "lost", amount: 50, probability: 0, health: "red", owner_id: "other" },
    { stage: "proposal", amount: null, probability: null, health: "red", owner_id: "other" },
  ];
  it("a seller sees only their open deals, never the company's risk", () => {
    expect(homeScope(deals, { leader: false, userId: "me" })).toEqual({
      openDeals: 1,
      openAmount: 100,
      weighted: 50,
      riskDeals: 1,
      riskAmount: 100,
    });
  });
  it("a leader sees every open deal", () => {
    expect(homeScope(deals, { leader: true, userId: "me" })).toEqual({
      openDeals: 3,
      openAmount: 400,
      weighted: 80,
      riskDeals: 2,
      riskAmount: 100,
    });
  });
  it("without a user id a seller sees nothing", () => {
    expect(homeScope(deals, { leader: false, userId: undefined }).openDeals).toBe(0);
  });
});

// specs/tanda-flujos CA7, CA8 (P-049, P-050)
import { CRM_IMPORT, nothingUrgentPrimary } from "./today-inbox";

describe("CA7 · empty Inicio names a path that exists", () => {
  it("«Importar desde tu CRM» goes to lead intake and says webhook or CSV", () => {
    expect(CRM_IMPORT.to).toBe("/leads/entrada");
    expect(CRM_IMPORT.label).toBe("Traer deals por webhook o CSV");
  });
});

describe("CA8 · «Nada urgente» primary by role", () => {
  it.each([["owner"], ["sales_leader"]])("%s searches companies of the ICP", (r) => {
    expect(nothingUrgentPrimary([r])).toBe("search");
  });
  it.each([["ae"], ["sdr"], [""]])("%s gets something they can use", (r) => {
    expect(nothingUrgentPrimary([r])).toBe("accounts");
  });
  it("a person with several roles keeps the leader's search", () => {
    expect(nothingUrgentPrimary(["ae", "sales_leader"])).toBe("search");
  });
});

describe("R7 (specs/ui-amigable D15): «Hoy» uses the person's local day", () => {
  const TZ0 = process.env.TZ;
  const restore = () => {
    if (TZ0 === undefined) delete process.env.TZ;
    else process.env.TZ = TZ0;
  };
  it("at 22:00 in UTC-3 today is still the 14th, and a meeting at 23:30 local is today", async () => {
    const { localDay, mergeInbox } = await import("./today-inbox");
    process.env.TZ = "America/Argentina/Buenos_Aires";
    try {
      const now = new Date("2026-12-15T01:00:00Z");
      const today = localDay(now);
      expect(today).toBe("2026-12-14");
      const items = mergeInbox(
        {
          tasks: [{ id: "a", title: "Mañana", due_date: "2026-12-15", created_at: "2026-12-01" }],
          meetings: [
            { id: "m", title: "Tarde", scheduled_at: "2026-12-15T02:30:00Z", account_id: null },
          ],
        },
        today,
      );
      expect(items.map((i) => [i.id, i.priority])).toEqual([
        ["m:m", 1],
        ["t:a", 2],
      ]);
    } finally {
      restore();
    }
  });
});
