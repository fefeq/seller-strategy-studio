// Turns a verified MCP caller into the same ToolCtx the in-app agent uses (current company + roles).
import { ToolError, type AuthContext } from "@lovable.dev/mcp-js";
import type { Db } from "@/lib/org-data";
import type { ToolCtx } from "@/lib/agent/tools";
import { safeErrorLog } from "@/lib/agent/safe-error-log";
import { supabaseForUser } from "./supabase";

type McpCtx = ToolCtx & { orgName: string };

const ROLE_UNREAD = "No pude leer tu rol en la empresa. Prueba de nuevo en unos minutos.";
/** The company or role query failed: not the same as having no company. */
class RoleReadError extends ToolError {}

/** What `enabled` of each conditional tool looks at, built once per request. */
export type McpAppContext = {
  /** True once the request turns out to be a `tools/list` (see markListing). */
  listing: boolean;
  /** null = they could not be read. */
  roles: string[] | null;
  /** The context already loaded, so the handler does not query again. */
  caller?: McpCtx;
};

/**
 * Never throws: a failure here would break the whole list. Without a company the role tools are not listed; if the
 * role cannot be read nothing is hidden, and the check when a tool runs says to try again.
 */
export async function mcpAppContext(auth: AuthContext): Promise<McpAppContext> {
  try {
    const caller = await mcpCtx(auth);
    return { listing: false, roles: caller.roles, caller };
  } catch (e) {
    const noCompany = e instanceof ToolError && !(e instanceof RoleReadError);
    if (!noCompany) console.error("MCP roles read failed", safeErrorLog(e));
    return { listing: false, roles: noCompany ? [] : null };
  }
}

/**
 * The SDK applies `enabled` to `tools/call` too, where a hidden tool answers «not found»; we want the permission
 * text of the handler. On a call it only evaluates the tool called, on a list all of them in order: so the first
 * tool of the server (list_companies) marks the request as a list, and only then is anything hidden.
 */
export const markListing = ({ appContext }: { appContext: McpAppContext }) => {
  appContext.listing = true;
  return true;
};

export const listedFor =
  (allowed: (roles: string[]) => boolean) =>
  ({ appContext }: { appContext: McpAppContext }) =>
    !appContext.listing || appContext.roles === null || allowed(appContext.roles);

export async function mcpCtx(ctx: AuthContext): Promise<McpCtx> {
  const loaded = (ctx as { appContext?: McpAppContext }).appContext?.caller;
  if (loaded) return loaded;
  const userId = ctx.getUserId();
  if (!ctx.isAuthenticated() || !userId) throw new ToolError("No autenticado");
  const db = supabaseForUser(ctx) as unknown as Db;
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("current_org_id")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw new RoleReadError(ROLE_UNREAD);
  const orgId = profile?.current_org_id;
  if (!orgId) throw new ToolError("No tienes empresa activa. Usa list_companies y switch_company.");
  const [{ data: members, error: membersError }, { data: org }] = await Promise.all([
    db.from("org_members").select("role").eq("org_id", orgId).eq("user_id", userId),
    db.from("organizations").select("name,currency").eq("id", orgId).maybeSingle(),
  ]);
  if (membersError) throw new RoleReadError(ROLE_UNREAD);
  if (!members?.length)
    throw new ToolError("No perteneces a la empresa activa. Usa switch_company.");
  return {
    db,
    orgId,
    userId,
    roles: members.map((m) => m.role),
    currency: org?.currency ?? "EUR",
    orgName: org?.name ?? "tu empresa",
  };
}

export const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
export const json = (v: unknown) => text(JSON.stringify(v, null, 2).slice(0, 60_000));
