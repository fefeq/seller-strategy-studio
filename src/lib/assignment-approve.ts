// P-010 (specs/tanda-hallazgos): approving the account assignment first says what moves, counted before applying with
// the same rules as apply_account_assignment (drizzle/migrations/0029): an account, an open deal (stage of kind open)
// or an open lead (new..sql) of a chosen account moves when its owner differs from the new person. No undo (out of scope).
import type { Db } from "@/lib/org-data";

export type Impact = { accounts: number; deals: number; leads: number };
type Owned = { account_id: string; owner_id: string | null; stage: string };
export type ImpactInput = {
  chosen: { account_id: string; user_id: string }[];
  accounts: { id: string; owner_id: string | null }[];
  deals: Owned[];
  leads: Owned[];
  openDealStages: string[];
};

/** Lead stages the RPC moves with the account (the open ones). */
export const OPEN_LEAD_STAGES = ["new", "contacted", "mql", "sql"];

export function assignmentImpact(i: ImpactInput): Impact {
  const to = new Map<string, string>();
  for (const c of i.chosen) if (!to.has(c.account_id)) to.set(c.account_id, c.user_id);
  const moves = (accountId: string, owner: string | null) =>
    to.has(accountId) && owner !== to.get(accountId);
  const open = new Set(i.openDealStages);
  return {
    accounts: i.accounts.filter((a) => moves(a.id, a.owner_id)).length,
    deals: i.deals.filter((d) => open.has(d.stage) && moves(d.account_id, d.owner_id)).length,
    leads: i.leads.filter(
      (l) => OPEN_LEAD_STAGES.includes(l.stage) && moves(l.account_id, l.owner_id),
    ).length,
  };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function impactText(m: Impact): string {
  return `Vas a reasignar ${count(m.accounts, "cuenta", "cuentas")}, ${count(m.deals, "deal", "deals")} y ${count(m.leads, "lead", "leads")}, también los que hoy lleva otra persona.`;
}

/** Ask with the count computed before applying; nothing is applied when the count cannot be read or the person says no. */
export async function approveAssignment(deps: {
  load: () => Promise<ImpactInput>;
  confirm: (text: string) => Promise<boolean>;
  apply: () => Promise<Impact>;
}): Promise<{ shown: Impact; applied: Impact } | null> {
  const shown = assignmentImpact(await deps.load());
  if (!(await deps.confirm(impactText(shown)))) return null;
  return { shown, applied: await deps.apply() };
}

const CHUNK = 100;
/** PostgREST answers at most this many rows per request (its max-rows); each read pages with .range until exhausted. */
const PAGE = 1000;

type Row = { account_id: string | null; owner_id: string | null; stage: string };

async function allPages(
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>,
): Promise<Owned[]> {
  const out: Owned[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? [])
      if (r.account_id)
        out.push({ account_id: r.account_id, owner_id: r.owner_id, stage: r.stage });
    if ((data ?? []).length < PAGE) return out;
  }
}

/** Reads the open deals and leads of the chosen accounts and the company's open deal stages (RLS scopes the company). */
export async function loadImpactInput(
  db: Db,
  chosen: ImpactInput["chosen"],
  accounts: ImpactInput["accounts"],
): Promise<ImpactInput> {
  const ids = [...new Set(chosen.map((c) => c.account_id))];
  const stages = await db.from("deal_stages").select("key").eq("kind", "open");
  if (stages.error) throw stages.error;
  const deals: Owned[] = [];
  const leads: Owned[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    const [d, l] = await Promise.all([
      allPages((from, to) =>
        db
          .from("deals")
          .select("account_id,owner_id,stage")
          .in("account_id", part)
          .order("id")
          .range(from, to),
      ),
      allPages((from, to) =>
        db
          .from("leads")
          .select("account_id,owner_id,stage")
          .in("account_id", part)
          .in("stage", OPEN_LEAD_STAGES)
          .order("id")
          .range(from, to),
      ),
    ]);
    deals.push(...d);
    leads.push(...l);
  }
  return {
    chosen,
    accounts,
    deals,
    leads,
    openDealStages: (stages.data ?? []).map((s) => s.key),
  };
}
