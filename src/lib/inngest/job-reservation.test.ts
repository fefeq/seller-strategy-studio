// @vitest-environment node
// G-004, CA4: background jobs and the lead flow reserve the work before spending, so a retry (Inngest or the
// hourly sweep) never pays for it again.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Fail } from "@/test/fake-db";

const h = vi.hoisted(() => ({ complete: vi.fn(), people: vi.fn(), posthog: vi.fn() }));
vi.mock("@/lib/orchestrator/runner", () => ({
  completeAccount: h.complete,
  applyAutoChanges: async () => [],
  findKeyPeople: h.people,
}));
vi.mock("@/lib/lead-qualify.server", () => ({
  qualifyLeadCore: async () => {
    throw new Error("sin IA en este test");
  },
}));
vi.mock("@/lib/notices.server", () => ({ deliverJobNotice: async () => undefined }));
vi.mock("@/lib/posthog-sync.server", () => ({ syncPosthogOrg: h.posthog }));

import { runBackgroundJob } from "@/lib/inngest/job-runner.server";
import { enrichLead, leadsToEnrich } from "@/lib/inngest/lead-tasks.server";

const unique = { job_locks: ["name"] };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.complete.mockReset().mockResolvedValue({ changes: [], found: false, blocked: null });
  h.people.mockReset().mockResolvedValue({ rows: [], blocked: null });
  h.posthog.mockReset().mockResolvedValue({ ok: false, error: "caído" });
});

const jobs = (kind: string, fail?: Fail) =>
  fakeDb(
    {
      background_jobs: [
        {
          id: "j1",
          org_id: "o1",
          user_id: "u1",
          kind,
          status: "queued",
          input: { accountId: "a1" },
        },
      ],
      accounts: [{ id: "a1", org_id: "o1", name: "Cuenta Sintética" }],
      org_members: [{ org_id: "o1", user_id: "u1", role: "owner" }],
    },
    { unique, ...(fail ? { fail } : {}) },
  );
const failDone: Fail = (o) =>
  o.table === "background_jobs" && (o.payload as { status?: string })?.status === "done"
    ? { message: "write refused" }
    : null;
const quiet = (p: Promise<unknown>) => p.catch(() => undefined);

describe("background-job", () => {
  it("a paid job that fails is not run again by the retry", async () => {
    h.complete.mockRejectedValue(new Error("boom"));
    const { db, tables } = jobs("complete_account");
    await quiet(runBackgroundJob(db, "j1", { final: false }));
    await quiet(runBackgroundJob(db, "j1", { final: false }));
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect(tables.background_jobs![0]!.status).toBe("failed");
  });

  it("a failed final write is noticed and does not repeat the work", async () => {
    const { db, tables } = jobs("complete_account", failDone);
    await expect(runBackgroundJob(db, "j1", { final: false })).rejects.toThrow();
    await quiet(runBackgroundJob(db, "j1", { final: false }));
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect(tables.background_jobs![0]!.status).toBe("failed");
  });

  it("an attempt cut half way leaves the job failed, without repeating it", async () => {
    const { db, tables } = jobs("complete_account");
    tables.job_locks = [{ name: "background_job:j1" }];
    tables.background_jobs![0]!.status = "running";
    await runBackgroundJob(db, "j1", { final: true, retry: true });
    expect(h.complete).not.toHaveBeenCalled();
    expect(tables.background_jobs![0]).toMatchObject({ status: "failed" });
  });

  it("a duplicate delivery leaves the one that is running alone", async () => {
    const { db, tables } = jobs("complete_account");
    tables.job_locks = [{ name: "background_job:j1" }];
    tables.background_jobs![0]!.status = "running";
    await runBackgroundJob(db, "j1", { final: false });
    expect(h.complete).not.toHaveBeenCalled();
    expect(tables.background_jobs![0]!.status).toBe("running");
  });

  it("nothing is spent when the reservation cannot be written, and the job is failed", async () => {
    const { db, tables } = jobs("complete_account", (o) =>
      o.table === "job_locks" ? { message: "down" } : null,
    );
    await expect(runBackgroundJob(db, "j1", { final: false })).rejects.toThrow();
    expect(h.complete).not.toHaveBeenCalled();
    expect(tables.background_jobs![0]).toMatchObject({
      status: "failed",
      error: "No se ha podido reservar la tarea. No se ha gastado nada.",
    });
  });

  it("a job that costs nothing keeps its retries", async () => {
    const { db } = jobs("posthog_sync");
    await quiet(runBackgroundJob(db, "j1", { final: false }));
    await quiet(runBackgroundJob(db, "j1", { final: false }));
    expect(h.posthog).toHaveBeenCalledTimes(2);
  });
});

const leads = (fail?: Fail) =>
  fakeDb(
    {
      leads: [
        {
          id: "l1",
          org_id: "o1",
          company: "Cuenta Sintética",
          email: "persona@example.invalid",
          account_id: "a1",
          owner_id: "u1",
          enriched_at: null,
          contact_name: null,
          stage: "new",
          created_at: new Date().toISOString(),
        },
      ],
      accounts: [{ id: "a1", org_id: "o1", name: "Cuenta Sintética", domain: "example.invalid" }],
    },
    { unique, ...(fail ? { fail } : {}) },
  );
const failFlow: Fail = (o) =>
  o.table === "leads" && (o.payload as { enriched_at?: string })?.enriched_at
    ? { message: "write refused" }
    : null;

describe("enrichLead", () => {
  it("a retry after a failed final write does not pay again", async () => {
    const { db } = leads(failFlow);
    await expect(enrichLead(db, "o1", "l1")).rejects.toThrow();
    expect(await enrichLead(db, "o1", "l1")).toEqual({ skipped: true });
    expect(h.complete).toHaveBeenCalledTimes(1);
    expect(h.people).toHaveBeenCalledTimes(1);
  });

  it("the hourly sweep leaves a reserved lead alone", async () => {
    const { db } = leads(failFlow);
    expect(await leadsToEnrich(db, "o1")).toEqual(["l1"]);
    await quiet(enrichLead(db, "o1", "l1"));
    expect(await leadsToEnrich(db, "o1")).toEqual([]);
  });

  it("a person can still repeat the flow", async () => {
    const { db } = leads();
    await enrichLead(db, "o1", "l1");
    await enrichLead(db, "o1", "l1", new Date(), { force: true, trigger: "manual" });
    expect(h.complete).toHaveBeenCalledTimes(2);
  });
});

type Flow = { steps: { complete?: { status: string; note: string } } };
const flowOf = (row: Record<string, unknown>) => (row.flow as Flow | null)?.steps.complete;

describe("a lead flow that did not finish is visible", () => {
  it("a failure after the reservation is written in leads.flow", async () => {
    const { db, tables } = leads(failFlow);
    await quiet(enrichLead(db, "o1", "l1"));
    expect(flowOf(tables.leads![0]!)).toMatchObject({ status: "failed" });
    expect(flowOf(tables.leads![0]!)!.note).toMatch(/Interrumpido: repite el flujo a mano/);
  });

  it("while it runs the lead says so, before anything is spent", async () => {
    const { db, tables } = leads();
    let seen: unknown;
    h.complete.mockImplementation(async () => {
      seen = flowOf(tables.leads![0]!);
      return { changes: [], found: false, blocked: null };
    });
    await enrichLead(db, "o1", "l1");
    expect(seen).toMatchObject({ status: "running" });
  });

  const cut = () => {
    const f = leads();
    f.tables.job_locks = [{ name: "lead_enrich:l1", locked_until: new Date().toISOString() }];
    f.tables.leads![0]!.flow = {
      steps: { complete: { status: "running", note: "…" } },
      people: [],
    };
    return f;
  };

  it("the retry of an attempt that was cut marks it, without paying", async () => {
    const { db, tables } = cut();
    await enrichLead(db, "o1", "l1", new Date(), { retry: true });
    expect(flowOf(tables.leads![0]!)).toMatchObject({ status: "failed" });
    expect(h.complete).not.toHaveBeenCalled();
  });

  it("a second delivery leaves the running one alone", async () => {
    const { db, tables } = cut();
    expect(await enrichLead(db, "o1", "l1")).toEqual({ skipped: true });
    expect(flowOf(tables.leads![0]!)).toMatchObject({ status: "running" });
  });

  it("a double click on «Repetir el flujo» pays once", async () => {
    const { db } = leads();
    const force = () => enrichLead(db, "o1", "l1", new Date(), { force: true, trigger: "manual" });
    const [a, b] = await Promise.allSettled([force(), force()]);
    expect([a.status, b.status].sort()).toEqual(["fulfilled", "rejected"]);
    expect(h.complete).toHaveBeenCalledTimes(1);
    await force(); // once it finished, a person can repeat it
    expect(h.complete).toHaveBeenCalledTimes(2);
  });

  it("the sweep reaches an older lead behind more than 100 reserved ones", async () => {
    const { db, tables } = leads();
    const base = tables.leads![0]!;
    tables.job_locks = [];
    for (let i = 0; i < 150; i++) {
      tables.leads!.push({
        ...base,
        id: `r${i}`,
        flow: { steps: {}, people: [] },
        created_at: new Date(Date.now() + 1000 + i).toISOString(),
      });
      tables.job_locks.push({ name: `lead_enrich:r${i}` });
    }
    expect(await leadsToEnrich(db, "o1")).toEqual(["l1"]);
  });
});
