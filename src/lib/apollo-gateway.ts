// Apollo.io through the Lovable connector gateway, plus the cores the screens (apollo.functions.ts),
// the agent and MCP share. Server-only usage: env vars are read inside the calls.
import { UserError } from "@/lib/errors";
import type { ToolCtx } from "@/lib/agent/tool-kit";
import { mustFind, ok } from "@/lib/agent/tool-kit";
import {
  enrichChanges,
  existingByDomain,
  existingStakeholder,
  type AccountDraft,
  type EnrichChange,
} from "@/lib/clay";
import {
  APOLLO_PUBLISHED_URL,
  APOLLO_WEBHOOK_PATH,
  MAX_REVEAL,
  apolloErrorText,
  companyParams,
  isApolloTimeout,
  matchDetails,
  matchToContact,
  normalizeDraft,
  canonicalCurrent,
  orgToAccount,
  peopleParams,
  searchPersonPreview,
  type ApolloCompanyQuery,
  type ApolloMatch,
  type ApolloOrg,
  type ApolloPeopleQuery,
  type ApolloSearchPerson,
  type PersonPreview,
  type RevealedContact,
} from "@/lib/apollo";
import { cleanDomain } from "@/lib/leads";
import { requireKey } from "@/lib/fit-key";
import { revealCost } from "@/lib/orchestrator/search";
import { logUsage, type Trigger } from "@/lib/orchestrator/usage";
import type { Need } from "@/lib/orchestrator/planner";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { normalizeVerificationEmail } from "@/lib/email-verification";
import {
  buildVerificationRow,
  recordApolloVerifications,
  type VerificationRow,
} from "@/lib/email-verification-writer";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/apollo";

function headers() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const apollo = process.env["APOLLO_API_KEY"];
  if (!lovable || !apollo)
    throw new UserError(
      "Apollo no está conectado a Nokko. Pide al Owner que lo conecte en Conexiones.",
    );
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${lovable}`,
    "X-Connection-Api-Key": apollo,
  };
}

async function apollo(
  path: string,
  params: [string, string][],
  body?: unknown,
  retry = true,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the Apollo response is untyped JSON; callers read the fields they need
): Promise<any> {
  const url = new URL(`${GATEWAY_URL}${path}`);
  for (const [k, v] of params) url.searchParams.append(k, v);
  const signal = AbortSignal.timeout(15_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
    if (res.status === 429 && retry) {
      const wait = Math.min(Number(res.headers.get("retry-after")) || 2, 8);
      await new Promise((r) => setTimeout(r, wait * 1000 + Math.random() * 400));
      return apollo(path, params, body, false);
    }
    if (!res.ok) {
      const raw = await res.text();
      console.error(`Apollo ${path} [${res.status}] body ${raw.length} chars`);
      const text = apolloErrorText(res.status, raw);
      // That one repeats the provider's words: it stays a plain error, which MCP never passes on.
      const Kind = text.startsWith("Apollo no ha aceptado") ? Error : UserError;
      throw Object.assign(new Kind(text), { status: res.status });
    }
    return await res.json();
  } catch (error) {
    if (signal.aborted) {
      throw Object.assign(
        new UserError(
          "Apollo no respondió en 15 segundos. No se ha reintentado para evitar un posible doble cobro. No podemos confirmar si Apollo consumió créditos; comprueba el consumo antes de repetir.",
        ),
        { code: "APOLLO_TIMEOUT" },
      );
    }
    throw error;
  }
}

/** An expired call may have been charged: it is logged as «sin dato» before the error goes up (D2). */
async function logTimeout<T>(c: ToolCtx, need: Need, trigger: Trigger, call: Promise<T>) {
  try {
    return await call;
  } catch (e) {
    if (isApolloTimeout(e))
      await logUsage(c, need, [{ service: "apollo", cost: null }], trigger).catch((x) =>
        console.error("integration_usage insert failed", safeErrorLog(x)),
      );
    throw e;
  }
}

/** Webhook URL (with its secret) Apollo posts phones to. `base` comes from the request host when there is one. */
function webhookUrl(base?: string) {
  const secret = process.env["APOLLO_WEBHOOK_SECRET"];
  if (!secret)
    throw new Error(
      "Falta configurar la recepción de teléfonos de Apollo. Avisa al equipo de Nokko.",
    );
  return `${base ?? `${APOLLO_PUBLISHED_URL}${APOLLO_WEBHOOK_PATH}`}?secret=${encodeURIComponent(secret)}`;
}

async function bulkMatch(
  details: Record<string, string>[],
  phone: boolean,
  webhookBase?: string,
): Promise<(RevealedContact | null)[]> {
  if (!details.length) return [];
  if (details.length > MAX_REVEAL)
    throw new Error(`Apollo revela como máximo ${MAX_REVEAL} personas a la vez. Elige menos.`);
  const params: [string, string][] = [["reveal_personal_emails", "false"]];
  if (phone) params.push(["reveal_phone_number", "true"], ["webhook_url", webhookUrl(webhookBase)]);
  const r = await apollo("/api/v1/people/bulk_match", params, { details });
  return ((r.matches ?? []) as (ApolloMatch | null)[]).map(matchToContact);
}

/**
 * Marks the phones as requested for this company (the webhook fills them in a few minutes). One batch: either
 * every paid mobile is left «pending» or the failure is raised; none is left behind half way.
 */
async function requestPhones(c: ToolCtx, people: RevealedContact[], stakeholderId: string | null) {
  const requested_at = new Date().toISOString();
  ok(
    await c.db.from("phone_reveals").upsert(
      people.map((p) => ({
        org_id: c.orgId,
        apollo_person_id: p.apolloId,
        stakeholder_id: stakeholderId,
        name: p.name,
        status: "pending",
        phones: [],
        requested_by: c.userId,
        requested_at,
        received_at: null,
      })),
      { onConflict: "org_id,apollo_person_id" },
    ),
  );
}

/** Mobiles this company already asked Apollo for. A failed read stops here: nothing is paid blind. */
async function askedPhones(c: ToolCtx, apolloIds: string[]) {
  const rows = ok(
    await c.db
      .from("phone_reveals")
      .select("apollo_person_id,name,status,phones,stakeholder_id")
      .eq("org_id", c.orgId)
      .in("apollo_person_id", apolloIds),
  );
  return (rows ?? []).filter((r) => r.status === "pending" || r.status === "delivered");
}

async function linkPhone(c: ToolCtx, apolloPersonId: string, stakeholderId: string) {
  ok(
    await c.db
      .from("phone_reveals")
      .update({ stakeholder_id: stakeholderId })
      .eq("org_id", c.orgId)
      .eq("apollo_person_id", apolloPersonId),
  );
}

export type PeoplePage = { account: string; page: number; hasMore: boolean; rows: PersonPreview[] };
/** `company` searches a company that is not an account yet (Descubiertos), by its domain. */
export async function findPeople(
  c: ToolCtx,
  a: {
    accountId: string;
    company?: { name: string; domain: string };
    query?: ApolloPeopleQuery;
    page?: number;
    trigger?: Trigger;
  },
): Promise<PeoplePage> {
  const acc =
    a.company ??
    (await mustFind<{ id: string; name: string; domain: string | null }>(
      c,
      "accounts",
      a.accountId,
      "esa cuenta",
      "id,name,domain",
    ));
  requireKey("cuenta", acc, "find_stakeholders");
  const page = a.page ?? 1;
  const r = await logTimeout(
    c,
    "find_stakeholders",
    a.trigger ?? "manual",
    apollo("/api/v1/mixed_people/api_search", peopleParams(acc.domain, a.query ?? {}, page)),
  );
  const rows = ((r.people ?? []) as ApolloSearchPerson[])
    .map(searchPersonPreview)
    .filter((x): x is PersonPreview => !!x);
  const total = Number(r.total_entries ?? r.pagination?.total_entries ?? 0);
  return { account: acc.name, page, hasMore: total > page * 25 && rows.length > 0, rows };
}

export type RevealResult = {
  contact: RevealedContact;
  stakeholderId: string;
  created: boolean;
  phone: "requested" | "cached" | "pending" | "no";
};

/** Reveals people found in search and adds (or completes) them on the account's stakeholder map. */
export async function revealToAccount(
  c: ToolCtx,
  a: { accountId: string; apolloIds: string[]; phone?: boolean; webhookBase?: string },
): Promise<RevealResult[]> {
  const acc = await mustFind<{ id: string; domain: string | null }>(
    c,
    "accounts",
    a.accountId,
    "esa cuenta",
    "id,domain",
  );
  const ids = [...new Set(a.apolloIds)].slice(0, MAX_REVEAL);
  // A mobile already asked (or delivered) is never paid again, also when a previous attempt failed half way.
  const asked = a.phone ? await askedPhones(c, ids) : [];
  const toPay = ids.filter((id) => !asked.some((r) => r.apollo_person_id === id));
  const matches = (
    toPay.length
      ? await logTimeout(
          c,
          a.phone ? "find_phone" : "find_email",
          "manual",
          bulkMatch(
            toPay.map((id) => ({ id })),
            !!a.phone,
            a.webhookBase,
          ),
        )
      : []
  ).filter((m): m is RevealedContact => !!m);
  if (matches.length) {
    // Right after the paid call, before any write that could fail. Every caller (screens, agent, MCP,
    // orchestrator) logs its spend here.
    await logUsage(
      c,
      a.phone ? "find_phone" : "find_email",
      [{ service: "apollo", cost: revealCost(matches.length, !!a.phone) }],
      "manual",
    );
    if (a.phone) await requestPhones(c, matches, null);
  }
  const { data: existing } = await c.db
    .from("stakeholders")
    .select("id,name,linkedin_url,email,title")
    .eq("org_id", c.orgId)
    .eq("account_id", acc.id);
  const has = existingStakeholder(existing ?? []);

  async function addToMap(m: RevealedContact) {
    const found = has({
      name: m.name,
      title: m.title,
      linkedin_url: m.linkedin_url,
      location: m.location,
    });
    if (found) {
      const cur = (existing ?? []).find((s) => s.id === found)!;
      const patch = {
        ...(m.email && !cur.email ? { email: m.email } : {}),
        ...(m.linkedin_url && !cur.linkedin_url ? { linkedin_url: m.linkedin_url } : {}),
        ...(m.title && !cur.title ? { title: m.title } : {}),
      };
      if (Object.keys(patch).length)
        ok(await c.db.from("stakeholders").update(patch).eq("org_id", c.orgId).eq("id", found));
      return { stakeholderId: found, created: false };
    }
    const row = ok(
      await c.db
        .from("stakeholders")
        .insert({
          org_id: c.orgId,
          account_id: acc.id,
          name: m.name,
          title: m.title,
          email: m.email,
          linkedin_url: m.linkedin_url,
        })
        .select("id")
        .single(),
    );
    if (!row?.id) throw new Error("No se ha podido añadir a la persona al mapa.");
    return { stakeholderId: row.id as string, created: true };
  }

  const out: RevealResult[] = [];
  for (const m of matches) {
    const added = await addToMap(m);
    if (a.phone) await linkPhone(c, m.apolloId, added.stakeholderId);
    out.push({ contact: m, ...added, phone: a.phone ? "requested" : "no" });
  }
  // Already asked: added with what was kept (the name), without calling Apollo.
  for (const r of asked) {
    if (!r.name) continue;
    const contact: RevealedContact = {
      apolloId: r.apollo_person_id,
      name: r.name,
      title: null,
      email: null,
      emailStatus: null,
      linkedin_url: null,
      location: null,
    };
    const added = await addToMap(contact);
    if (!r.stakeholder_id) await linkPhone(c, r.apollo_person_id, added.stakeholderId);
    const number =
      r.status === "delivered"
        ? (((r.phones as { number: string }[] | null) ?? [])[0]?.number ?? null)
        : null;
    if (number && added.created)
      ok(
        await c.db
          .from("stakeholders")
          .update({ phone: number })
          .eq("org_id", c.orgId)
          .eq("id", added.stakeholderId),
      );
    out.push({ contact, ...added, phone: number ? "cached" : "pending" });
  }
  const now = new Date();
  await recordApolloVerifications(
    matches
      .map((m) =>
        buildVerificationRow({
          orgId: c.orgId,
          email: m.email,
          providerStatus: m.emailStatus,
          requestedBy: c.userId,
          now,
        }),
      )
      .filter((r): r is VerificationRow => !!r),
  );
  return out;
}

/** Reveals the email (and optionally the mobile) of a stakeholder already on a map. */
export async function revealStakeholder(
  c: ToolCtx,
  a: { stakeholderId: string; phone?: boolean; webhookBase?: string },
): Promise<{
  found: boolean;
  contact: RevealedContact | null;
  phone: "requested" | "cached" | "pending" | "no";
  phoneNumber: string | null;
  /** A different email Apollo returned: kept as a proposal, never written over the saved one. */
  proposedEmail: string | null;
}> {
  const s = await mustFind<{
    id: string;
    name: string;
    email: string | null;
    linkedin_url: string | null;
    title: string | null;
    phone: string | null;
    account_id: string;
  }>(
    c,
    "stakeholders",
    a.stakeholderId,
    "esa persona",
    "id,name,email,linkedin_url,title,phone,account_id",
  );
  const acc = await mustFind<{ domain: string | null }>(
    c,
    "accounts",
    s.account_id,
    "la cuenta de esa persona",
    "id,domain",
  );
  if (a.phone) {
    // Cache first: a delivered phone costs nothing to reuse; a pending one is on its way.
    const { data: prev } = await c.db
      .from("phone_reveals")
      .select("status,phones")
      .eq("org_id", c.orgId)
      .eq("stakeholder_id", s.id)
      .order("requested_at", { ascending: false })
      .limit(1);
    const last = prev?.[0];
    const cached =
      last?.status === "delivered"
        ? (((last.phones as { number: string }[] | null) ?? [])[0]?.number ?? null)
        : null;
    if (cached) {
      if (!s.phone)
        ok(
          await c.db
            .from("stakeholders")
            .update({ phone: cached })
            .eq("org_id", c.orgId)
            .eq("id", s.id),
        );
      return {
        found: true,
        contact: null,
        phone: "cached",
        phoneNumber: cached,
        proposedEmail: null,
      };
    }
    if (last?.status === "pending")
      return {
        found: true,
        contact: null,
        phone: "pending",
        phoneNumber: null,
        proposedEmail: null,
      };
  }
  const [m] = await logTimeout(
    c,
    a.phone ? "find_phone" : "find_email",
    "manual",
    bulkMatch(
      [
        matchDetails({
          name: s.name,
          email: s.email,
          linkedin_url: s.linkedin_url,
          domain: cleanDomain(acc.domain),
        }),
      ],
      !!a.phone,
      a.webhookBase,
    ),
  );
  if (!m)
    return { found: false, contact: null, phone: "no", phoneNumber: null, proposedEmail: null };
  // Keep and propose (Fede, NK-0173): a different email from Apollo never overwrites the saved one.
  const proposedEmail =
    m.email &&
    s.email &&
    normalizeVerificationEmail(m.email) !== normalizeVerificationEmail(s.email)
      ? m.email
      : null;
  // Spend first, then the pending mobile, then the contact: a failed write never loses or repeats the charge.
  await logUsage(
    c,
    a.phone ? "find_phone" : "find_email",
    [{ service: "apollo", cost: revealCost(1, !!a.phone) }],
    "manual",
  );
  if (a.phone) await requestPhones(c, [m], s.id);
  const patch = {
    ...(m.email && !s.email ? { email: m.email } : {}),
    ...(m.linkedin_url && !s.linkedin_url ? { linkedin_url: m.linkedin_url } : {}),
    ...(m.title && !s.title ? { title: m.title } : {}),
  };
  if (Object.keys(patch).length)
    ok(await c.db.from("stakeholders").update(patch).eq("org_id", c.orgId).eq("id", s.id));
  const verification = buildVerificationRow({
    orgId: c.orgId,
    email: m.email,
    providerStatus: m.emailStatus,
    requestedBy: c.userId,
    now: new Date(),
  });
  if (verification) await recordApolloVerifications([verification]);
  return {
    found: true,
    contact: m,
    phone: a.phone ? "requested" : "no",
    phoneNumber: null,
    proposedEmail,
  };
}

export type CompanyHit = AccountDraft & { existingId: string | null };
export async function findCompanies(
  c: ToolCtx,
  a: { query: ApolloCompanyQuery; page?: number; trigger?: Trigger },
): Promise<{ page: number; hasMore: boolean; rows: CompanyHit[] }> {
  const page = a.page ?? 1;
  const r = await logTimeout(
    c,
    "icp_companies",
    a.trigger ?? "manual",
    apollo("/api/v1/mixed_companies/search", companyParams(a.query, page)),
  );
  const orgs = [
    ...((r.organizations ?? []) as ApolloOrg[]),
    ...((r.accounts ?? []) as ApolloOrg[]),
  ];
  const { data } = await c.db
    .from("accounts")
    .select("id,domain")
    .eq("org_id", c.orgId)
    .not("domain", "is", null)
    .limit(5000);
  const has = existingByDomain(data ?? []);
  const totalPages = Number(r.pagination?.total_pages ?? 0);
  return {
    page,
    hasMore: totalPages > page,
    rows: orgs.map((o) => {
      const d = normalizeDraft(orgToAccount(o));
      return { ...d, existingId: has(d.domain) };
    }),
  };
}

export type ApolloEnrichment = {
  found: boolean;
  company: AccountDraft | null;
  changes: EnrichChange[];
};
export async function enrichAccount(
  c: ToolCtx,
  accountId: string,
  trigger: Trigger = "manual",
): Promise<ApolloEnrichment> {
  const acc = await mustFind<{
    id: string;
    name: string;
    domain: string | null;
    industry: string | null;
    size: string | null;
    country: string | null;
    notes: string | null;
  }>(c, "accounts", accountId, "esa cuenta", "id,name,domain,industry,size,country,notes");
  requireKey("cuenta", acc, "enrich_account");
  const domain = cleanDomain(acc.domain)!;
  const r = await logTimeout(
    c,
    "enrich_account",
    trigger,
    apollo("/api/v1/organizations/bulk_enrich", [["domains[]", domain]]),
  );
  const org = ((r.organizations ?? []) as (ApolloOrg | null)[])[0];
  if (!org) return { found: false, company: null, changes: [] };
  const company = normalizeDraft(orgToAccount(org));
  return { found: true, company, changes: enrichChanges(canonicalCurrent(acc), company) };
}
