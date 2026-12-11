// Reads the four sources of the queue (ADR-002). It runs with the browser client (RLS), the session client and the
// privileged one (daily email), so every filter that replicates RLS is written here explicitly (specs/cola-unica §6).
// It only reads. It never imports a .server module: the browser uses it.
import { SPEND_TOOLS, spendAmounts } from "@/lib/agent/spend-confirm";
import {
  decisionQueue,
  emptyRows,
  stageMoveOf,
  type QueueItem,
  type QueueRows,
  type QueueSource,
} from "@/lib/decision-queue";
import { fetchAll } from "@/lib/fetch-all";
import type { Db } from "@/lib/org-data";
import { canDecideApprovals } from "@/lib/roles";
import { sortStages, stageByLabel, stageLabel, type Stage } from "@/lib/stages";
import { canApplyChange } from "@/lib/strategy-execute";
import { canSeeTeam } from "@/lib/suggestion-board";

export type QueueScope = { orgId: string; userId: string; roles: string[] };
export type DecisionQueue = {
  items: QueueItem[];
  /** Sources that could not be read: with any, nobody says «Estás al día» (S10). */
  failed: QueueSource[];
  /** Sources this person has. */
  asked: QueueSource[];
};

const argId = (args: unknown, key: string): string | null => {
  const v = args && typeof args === "object" ? (args as Record<string, unknown>)[key] : null;
  return typeof v === "string" && v ? v : null;
};
const unique = (ids: (string | null | undefined)[]) => [
  ...new Set(ids.filter((x): x is string => !!x)),
];

/** A name, a title or a cost that cannot be read only makes the row say less; it never hides a decision. */
async function lookup<T>(
  ids: string[],
  read: (ids: string[]) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  if (!ids.length) return [];
  try {
    const out: T[] = [];
    // Long «in» lists do not fit in a request URL.
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await read(ids.slice(i, i + 200));
      if (!error) out.push(...(data ?? []));
    }
    return out;
  } catch {
    return [];
  }
}

/** D23: the deal and the destination of every stage change, so «Aplicar» is pressed knowing what moves. */
async function loadMoves(db: Db, orgId: string, rows: QueueRows) {
  const moves = rows.approvals.flatMap((a) => {
    const m = stageMoveOf(a);
    return m ? [{ id: a.id, ...m }] : [];
  });
  if (!moves.length) return;
  const [deals, stages] = await Promise.all([
    lookup(unique(moves.map((m) => m.dealId)), (ids) =>
      db.from("deals").select("id,name").eq("org_id", orgId).in("id", ids),
    ),
    // A failed read is not «the default stages»: the destination stays unknown.
    Promise.resolve(
      db
        .from("deal_stages")
        .select("key,label,position,kind,board_group,probability")
        .eq("org_id", orgId),
    ).then(
      (r) => (r.error ? null : sortStages((r.data ?? []) as Stage[])),
      () => null,
    ),
  ]);
  for (const m of moves) {
    const key = stages && stageByLabel(m.stage, stages);
    rows.moves[m.id] = {
      dealId: m.dealId,
      deal: deals.find((d) => d.id === m.dealId)?.name ?? null,
      stage: key ? stageLabel(key, stages) : null,
    };
  }
}

export async function loadDecisionQueue(db: Db, scope: QueueScope): Promise<DecisionQueue> {
  const { orgId, userId, roles } = scope;
  const rows: QueueRows = emptyRows();
  const failed: QueueSource[] = [];
  const asked: QueueSource[] = ["suggestions", "actions"];

  const source = async (name: QueueSource, read: () => Promise<void>) => {
    try {
      await read();
    } catch {
      failed.push(name);
    }
  };

  const approver = canDecideApprovals(roles);
  // Whoever may apply a product change may apply at least that; owner and sales_leader apply all of them.
  const strategist = canApplyChange(roles, "products");
  const everyTable = canApplyChange(roles, null);
  if (approver) asked.push("approvals");
  if (strategist) asked.push("strategy");

  await Promise.all([
    source("suggestions", async () => {
      rows.suggestions = (
        await fetchAll((a, b) =>
          db
            .from("suggestions")
            .select(
              "id,title,body,priority,link,action,created_at,detector,dedupe_key,strategy,user_id",
            )
            .eq("org_id", orgId)
            .eq("status", "pending")
            .or(`user_id.is.null,user_id.eq.${userId}`)
            .order("id")
            .range(a, b),
        )
      ).rows;
    }),
    source("actions", async () => {
      rows.actions = (
        await fetchAll((a, b) =>
          db
            .from("agent_pending_actions")
            .select("id,tool,args,source,summary,conversation_id,created_at")
            .eq("org_id", orgId)
            .eq("user_id", userId)
            .eq("status", "pending")
            .order("id")
            .range(a, b),
        )
      ).rows;
    }),
    approver
      ? source("approvals", async () => {
          rows.approvals = (
            await fetchAll((a, b) =>
              db
                .from("approvals")
                .select("id,kind,title,evidence,created_by,created_at")
                .eq("org_id", orgId)
                .eq("status", "pending")
                .order("id")
                .range(a, b),
            )
          ).rows;
        })
      : null,
    strategist
      ? source("strategy", async () => {
          rows.changes = (
            await fetchAll((a, b) => {
              let q = db
                .from("strategy_changes")
                .select(
                  "id,suggestion_id,element,op,target_table,values,base,created_by,created_at",
                )
                .eq("org_id", orgId)
                .eq("status", "pending");
              if (!everyTable) q = q.eq("target_table", "products");
              return q.order("id").range(a, b);
            })
          ).rows;
          // D25: without its suggestion a change is not listed, so a failed read is a failed source.
          const ids = unique(rows.changes.map((c) => c.suggestion_id));
          for (let i = 0; i < ids.length; i += 200) {
            let q = db
              .from("suggestions")
              .select("id,title,status,strategy")
              .eq("org_id", orgId)
              .in("id", ids.slice(i, i + 200));
            // The RLS of suggestions: members read their own and unassigned ones, leaders all of them.
            if (!canSeeTeam(roles)) q = q.or(`user_id.is.null,user_id.eq.${userId}`);
            const { data, error } = await q;
            if (error) throw error;
            for (const s of data ?? []) rows.origins[s.id] = s;
          }
        })
      : null,
  ]);

  const pilot = rows.actions.filter((a) => a.source === "autopilot");
  const meetings = await lookup(unique(pilot.map((a) => argId(a.args, "meeting_id"))), (ids) =>
    db.from("meetings").select("id,account_id").eq("org_id", orgId).in("id", ids),
  );
  for (const m of meetings) if (m.account_id) rows.meetingAccounts[m.id] = m.account_id;

  const accountIds = unique([
    ...pilot.map((a) => argId(a.args, "account_id")),
    ...Object.values(rows.meetingAccounts),
  ]);
  const tools = unique(rows.actions.map((a) => a.tool)).filter((t) => t in SPEND_TOOLS);

  const [accounts, people] = await Promise.all([
    lookup(accountIds, (ids) =>
      db.from("accounts").select("id,name").eq("org_id", orgId).in("id", ids),
    ),
    lookup(
      unique([
        ...rows.approvals.map((a) => a.created_by),
        ...rows.changes.map((c) => c.created_by),
      ]),
      (ids) => db.from("profiles").select("id,full_name").in("id", ids),
    ),
    ...tools.map(async (tool) => {
      rows.costs[tool] = await spendAmounts(db, orgId, tool);
      return [];
    }),
  ]);
  for (const a of accounts as { id: string; name: string }[]) rows.accountNames[a.id] = a.name;
  for (const p of people as { id: string; full_name: string | null }[])
    if (p.full_name) rows.people[p.id] = p.full_name;

  const decisions = await lookup(unique(rows.changes.map((c) => c.suggestion_id)), (ids) =>
    db
      .from("strategy_decisions")
      .select("suggestion_id,decided_by")
      .eq("org_id", orgId)
      .eq("decision", "accepted")
      .in("suggestion_id", ids),
  );
  for (const d of decisions) (rows.acceptedBy[d.suggestion_id] ??= []).push(d.decided_by);
  await loadMoves(db, orgId, rows);

  return { items: decisionQueue(rows, scope), failed, asked };
}
