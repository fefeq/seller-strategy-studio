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

  it("nothing is spent when the reservation cannot be written", async () => {
    const { db } = jobs("complete_account", (o) =>
      o.table === "job_locks" ? { message: "down" } : null,
    );
    await expect(runBackgroundJob(db, "j1", { final: false })).rejects.toThrow();
    expect(h.complete).not.toHaveBeenCalled();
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
