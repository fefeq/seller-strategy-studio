// specs/ui-amigable capa 3 (CA3, E2–E4, S3; escenarios E-3.1, 3.2, 3.3, 3.5, 3.6, 3.7, 3.10): the cards of Inicio come
// from one pure rule. Up to 4, only with a count above zero, in the order of urgency of each role, never an invented
// number: a source that could not be read gives no card, and a failed queue never says zero. Fictional data only.
import { describe, expect, it } from "vitest";
import {
  HOME_CARD_MAX,
  homeCards,
  homeRole,
  homeUpToDate,
  type HomeCardsInput,
} from "./home-cards";
import { incompleteAccount } from "./account-filters";

const ME = "u-me";
const OTHER = "u-other";
const NOW = new Date("2026-12-14T10:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 864e5).toISOString();

type QItem = NonNullable<HomeCardsInput["queue"]>["items"][number];
const item = (key: string, kind: QItem["kind"], priority: 1 | 2 | 3): QItem => ({
  key,
  kind,
  priority,
});

const deal = (
  id: string,
  o: Partial<NonNullable<HomeCardsInput["home"]>["deals"][number]> = {},
) => ({
  id,
  stage: "discovery",
  amount: 1000,
  probability: 20,
  health: "green",
  owner_id: ME,
  segment_id: null,
  close_date: null,
  closed_at: null,
  created_at: daysAgo(60),
  updated_at: daysAgo(1),
  ...o,
});
const account = (
  id: string,
  o: Partial<NonNullable<HomeCardsInput["home"]>["accounts"][number]> = {},
) => ({
  id,
  industry: "Software",
  size: "51–200 empleados",
  country: "ES",
  owner_id: ME,
  ...o,
});

/** A company where every source was read and nothing is pending. */
function base(o: Partial<HomeCardsInput> = {}): HomeCardsInput {
  return {
    role: "leader",
    userId: ME,
    hasOrg: true,
    queue: { items: [], failed: [] },
    home: { deals: [deal("d0")], accounts: [account("a0")], meetings: [] },
    stale: { segments: [], staleDays: null },
    onboarding: { session: { step: "roadmap", completed_at: null }, setupPct: 100 },
    replies: null,
    leads: [],
    tasks: [],
    now: NOW,
    ...o,
  };
}

const ids = (i: HomeCardsInput) => homeCards(i).map((c) => c.id);

describe("homeRole", () => {
  it("Owner and Sales Leader are leaders; SDR its own; AE and the rest, AE", () => {
    expect(homeRole(["owner"])).toBe("leader");
    expect(homeRole(["sales_leader", "sdr"])).toBe("leader");
    expect(homeRole(["sdr"])).toBe("sdr");
    expect(homeRole(["ae"])).toBe("ae");
    expect(homeRole(["cs"])).toBe("ae");
    expect(homeRole([])).toBe("ae");
  });
});

describe("Owner / Sales Leader (E-3.1)", () => {
  // Acme Demo: 3 urgent suggestions, 2 deals at risk, 5 incomplete accounts and the strategy with 4 steps closed.
  const acme = () =>
    base({
      queue: {
        items: [
          item("s:1", "suggestion", 1),
          item("s:2", "suggestion", 1),
          item("a:3", "action", 1),
          item("s:4", "suggestion", 3),
          item("p:5", "approval", 2),
        ],
        failed: [],
      },
      home: {
        deals: [
          deal("d1", { health: "red" }),
          deal("d2", { health: "red", owner_id: OTHER }),
          deal("d3"),
        ],
        accounts: [
          ...["n1", "n2", "n3", "n4", "n5"].map((id) => account(id, { country: null })),
          account("ok1"),
        ],
        meetings: [],
      },
      onboarding: { session: { step: "diagnosis", completed_at: null }, setupPct: 60 },
    });

  it.each(["owner", "sales_leader"])(
    "%s sees 4 cards in urgency order with the real figures",
    (r) => {
      const cards = homeCards({ ...acme(), role: homeRole([r]) });
      expect(cards.map((c) => c.id)).toEqual(["urgent", "risk", "accounts", "strategy"]);
      expect(cards.map((c) => c.count)).toEqual([3, 2, 5, 3]);
      expect(cards[0]).toMatchObject({
        title: "Decide lo urgente",
        line: "3 decisiones urgentes te esperan",
      });
      expect(cards[1]).toMatchObject({
        title: "Rescata deals en riesgo",
        line: "2 deals en riesgo",
      });
      expect(cards[2]).toMatchObject({ title: "Completa 5 cuentas" });
      // D13: «te faltan N de 7» counts only closed steps (4 closed → 3 left), the same number as the sidebar.
      expect(cards[3]).toMatchObject({
        title: "Termina tu estrategia",
        line: "Te faltan 3 de 7 pasos",
      });
    },
  );

  it("never more than 4: approvals wait for a free place", () => {
    expect(homeCards(acme())).toHaveLength(HOME_CARD_MAX);
    expect(HOME_CARD_MAX).toBe(4);
    const noRisk = acme();
    noRisk.home!.deals = [deal("d3")];
    expect(ids(noRisk)).toEqual(["urgent", "accounts", "strategy", "approvals"]);
  });

  it("with the strategy finished, «Aprobaciones pendientes» takes its place", () => {
    const done = acme();
    done.onboarding = { session: { step: "roadmap", completed_at: null }, setupPct: 100 };
    const cards = homeCards(done);
    expect(cards.map((c) => c.id)).toEqual(["urgent", "risk", "accounts", "approvals"]);
    expect(cards[3]).toMatchObject({ count: 1, line: "1 aprobación pendiente" });
  });

  it("each card goes straight to the screen of the action, with the item when there is one", () => {
    const one = acme();
    one.home!.deals = [deal("d1", { health: "red" })];
    const by = Object.fromEntries(homeCards(one).map((c) => [c.id, c]));
    expect(by.urgent!.target).toEqual({ to: "/inbox", item: "s:1" });
    expect(by.risk!.target).toEqual({ to: "/deals", deal: "d1" });
    expect(by.strategy!.target).toEqual({ to: "/onboarding" });
    expect(homeCards(acme()).find((c) => c.id === "risk")!.target).toEqual({ to: "/deals" });
  });

  it("each card carries the piece and the pastel of its destination", () => {
    const by = Object.fromEntries(homeCards(acme()).map((c) => [c.id, c.illustration]));
    expect(by).toEqual({
      urgent: "al-dia",
      risk: "pipeline",
      accounts: "cuentas",
      strategy: "guia",
    });
  });
});

describe("«Completa N cuentas» only navigates (E-3.10)", () => {
  it("goes to the «Sin completar» filter and launches nothing", () => {
    const i = base({
      home: {
        deals: [deal("d0")],
        accounts: ["a", "b", "c", "d", "e"].map((id) => account(id, { industry: null })),
        meetings: [],
      },
    });
    const card = homeCards(i).find((c) => c.id === "accounts")!;
    expect(card.target).toEqual({ to: "/accounts", filtro: "sin-completar" });
    expect(card.line).toBe("Les falta sector, tamaño o país");
    expect(Object.keys(card).sort()).toEqual([
      "count",
      "id",
      "illustration",
      "line",
      "target",
      "title",
    ]);
  });
  it("uses the shared rule of the accounts filter (sector, size or country missing)", () => {
    expect(incompleteAccount({ industry: "x", size: "y", country: "ES" })).toBe(false);
    expect(incompleteAccount({ industry: null, size: "y", country: "ES" })).toBe(true);
    expect(incompleteAccount({ industry: "x", size: "", country: "ES" })).toBe(true);
    expect(incompleteAccount({ industry: "x", size: "y", country: null })).toBe(true);
  });
  it("at the read cap of 1 000 rows the count is not known: no card instead of a short number", () => {
    const many = Array.from({ length: 1000 }, (_, n) => account(`x${n}`, { size: null }));
    expect(
      ids(base({ home: { deals: [deal("d0")], accounts: many, meetings: [] } })),
    ).not.toContain("accounts");
  });
});

describe("AE sees only their own (E-3.2)", () => {
  const ae = () =>
    base({
      role: "ae",
      onboarding: undefined,
      queue: { items: [item("s:9", "suggestion", 2), item("s:8", "suggestion", 1)], failed: [] },
      home: {
        // 1 own deal without activity for 40 days; 4 deals at risk of other people.
        deals: [
          deal("mine", { updated_at: daysAgo(40) }),
          ...["o1", "o2", "o3", "o4"].map((id) => deal(id, { owner_id: OTHER, health: "red" })),
        ],
        accounts: [account("a1", { industry: null, owner_id: OTHER })],
        meetings: [
          {
            id: "m-other",
            title: "Reunión ajena",
            scheduled_at: "2026-12-14T11:00:00Z",
            account_id: null,
            deal_id: null,
            created_by: OTHER,
          },
          {
            id: "m1",
            title: "Demo con Norte SA",
            scheduled_at: "2026-12-14T15:00:00Z",
            account_id: "a1",
            deal_id: "mine",
            created_by: OTHER,
          },
        ],
      },
      replies: 4,
    });

  it("next meeting, own stale deals, replies and own suggestions; no company risk, no accounts", () => {
    const cards = homeCards(ae());
    expect(cards.map((c) => c.id)).toEqual(["next", "stale", "replies", "suggestions"]);
    expect(cards.find((c) => c.id === "stale")).toMatchObject({
      count: 1,
      line: "1 deal sin actividad",
    });
    expect(ids(ae())).not.toContain("risk");
    expect(ids(ae())).not.toContain("accounts");
  });

  it("the next meeting is theirs (created by them or on their deal) and opens its deal", () => {
    const next = homeCards(ae()).find((c) => c.id === "next")!;
    expect(next.title).toBe("Prepara tu próxima reunión");
    expect(next.line).toContain("Demo con Norte SA");
    expect(next.target).toEqual({ to: "/deals", deal: "mine" });
  });

  it("without a meeting, the most urgent task of theirs", () => {
    const i = ae();
    i.home!.meetings = [];
    i.tasks = [
      { id: "t1", title: "Enviar propuesta a Delta SRL", due_date: "2026-12-20", account_id: null },
      { id: "t2", title: "Llamar a Kappa SA", due_date: "2026-12-13", account_id: "a1" },
    ];
    const next = homeCards(i).find((c) => c.id === "next")!;
    expect(next).toMatchObject({ title: "Cierra tu próxima tarea", line: "Llamar a Kappa SA" });
    expect(next.target).toEqual({ to: "/accounts/$id", id: "a1" });
  });

  it("the stale threshold comes from staleDeals, never a fixed 14 days", () => {
    const i = ae();
    i.stale = { segments: [], staleDays: 45 };
    expect(ids(i)).not.toContain("stale");
    i.stale = undefined;
    expect(ids(i)).not.toContain("stale");
  });
});

describe("SDR without a linked mailbox (E-3.3)", () => {
  const lead = (
    id: string,
    o: { owner_id?: string | null; stage?: string; qualification?: unknown } = {},
  ) => ({
    id,
    owner_id: ME,
    stage: "new",
    qualification: null,
    ...o,
  });
  const sdr = () =>
    base({
      role: "sdr",
      onboarding: undefined,
      replies: null,
      leads: [
        ...["l1", "l2", "l3", "l4", "l5"].map((id) => lead(id)),
        lead("l6", { owner_id: null, stage: "contacted" }),
        lead("other", { owner_id: OTHER }),
        lead("closed", { stage: "disqualified" }),
      ],
      tasks: [
        { id: "t1", title: "Seguimiento", due_date: "2026-12-14", account_id: null },
        { id: "t2", title: "Luego", due_date: "2026-12-30", account_id: null },
      ],
      queue: { items: [item("s:1", "suggestion", 2)], failed: [] },
    });

  it("leads to qualify with 6, today's tasks and suggestions; no replies card, not even with 0", () => {
    const cards = homeCards(sdr());
    expect(cards.map((c) => c.id)).toEqual(["leads", "tasks", "suggestions"]);
    expect(cards[0]).toMatchObject({
      count: 6,
      title: "Califica tus leads",
      line: "6 leads sin calificar",
    });
    expect(cards[0]!.target).toEqual({ to: "/leads" });
    expect(cards[1]).toMatchObject({ count: 1, target: { to: "#hoy" } });
    const zero = sdr();
    zero.replies = 0;
    expect(ids(zero)).not.toContain("replies");
  });

  it("with replies it shows them, still at most 4", () => {
    const i = sdr();
    i.replies = 2;
    expect(ids(i)).toEqual(["leads", "replies", "tasks", "suggestions"]);
  });

  it("leads not read yet: no card, never a 0", () => {
    expect(ids(base({ ...sdr(), leads: undefined }))).not.toContain("leads");
  });
});

describe("the queue failed (E-3.5)", () => {
  it("no queue card says 0 or an old number, the rest stays", () => {
    const i = base({
      queue: { items: [item("s:1", "suggestion", 1)], failed: ["suggestions"] },
      home: {
        deals: [deal("d1", { health: "red" }), deal("d2", { health: "red" })],
        accounts: [account("a")],
        meetings: [],
      },
    });
    const cards = homeCards(i);
    expect(cards.map((c) => c.id)).toEqual(["risk"]);
    expect(cards[0]!.count).toBe(2);
    expect(homeUpToDate(i)).toBe(false);
  });
  it("a queue not read yet gives no queue card either", () => {
    expect(ids(base({ queue: undefined }))).toEqual([]);
  });
  it.each(["leader", "ae", "sdr"] as const)("%s: no card ever has a count of 0", (role) => {
    for (const c of homeCards(base({ role, replies: 0 }))) expect(c.count).not.toBe(0);
  });
});

describe("up to date, 0 cards (E-3.6)", () => {
  it("everything read and nothing pending: no cards and Inicio may say «Estás al día»", () => {
    const i = base();
    expect(homeCards(i)).toEqual([]);
    expect(homeUpToDate(i)).toBe(true);
  });
  it.each([
    ["home", { home: undefined }],
    ["queue", { queue: undefined }],
    ["onboarding of a leader", { onboarding: undefined }],
  ] as const)("with %s unknown it never says «al día»", (_n, o) => {
    expect(homeUpToDate(base(o as Partial<HomeCardsInput>))).toBe(false);
  });
  it("an AE without stale settings or tasks read is not «al día» yet", () => {
    expect(homeUpToDate(base({ role: "ae", onboarding: undefined, stale: undefined }))).toBe(false);
    expect(homeUpToDate(base({ role: "ae", onboarding: undefined, tasks: undefined }))).toBe(false);
    expect(homeUpToDate(base({ role: "ae", onboarding: undefined }))).toBe(true);
  });
});

describe("new company (E-3.7)", () => {
  const fresh = () =>
    base({
      onboarding: { session: null, setupPct: 0 },
      home: { deals: [], accounts: [], meetings: [] },
      queue: { items: [item("s:1", "suggestion", 1)], failed: [] },
    });
  it("an Owner with no data and no onboarding started sees one card: «Empieza tu puesta en marcha»", () => {
    const cards = homeCards(fresh());
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      id: "start",
      title: "Empieza tu puesta en marcha",
      illustration: "guia",
      target: { to: "/onboarding" },
    });
  });
  it("an AE of a new company sees their normal cards, never the onboarding", () => {
    expect(ids({ ...fresh(), role: "ae", onboarding: undefined })).not.toContain("start");
  });
  it("a company with data whose leader never started: the start card takes the strategy place", () => {
    const i = fresh();
    i.home = { deals: [deal("d1", { health: "red" })], accounts: [], meetings: [] };
    expect(ids(i)).toEqual(["urgent", "risk", "start"]);
  });
  it("without a company there is one card: «Crea tu empresa»", () => {
    const cards = homeCards(base({ hasOrg: false, home: undefined, queue: undefined }));
    expect(cards.map((c) => [c.id, c.target])).toEqual([["company", { to: "create-org" }]]);
  });
});
