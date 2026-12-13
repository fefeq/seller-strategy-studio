import { ROLES, type Role } from "@/lib/roles";

export type JoinedRow = { org_id: string; role: string; created_at: string; name: string };
export type JoinedNotice = { orgId: string; name: string; text: string };

/**
 * accept_invites answers how many memberships it created. The n newest ones are the companies just joined, so the
 * person is told which company and with what role (a company that was already theirs never changes silently).
 */
export function joinedNotices(rows: JoinedRow[], count: unknown): JoinedNotice[] {
  const n = typeof count === "number" && Number.isFinite(count) ? Math.floor(count) : 0;
  if (n <= 0) return [];
  return [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, n)
    .map((r) => ({
      orgId: r.org_id,
      name: r.name,
      text: `Te uniste a ${r.name} como ${ROLES[r.role as Role]?.label ?? r.role}.`,
    }));
}
