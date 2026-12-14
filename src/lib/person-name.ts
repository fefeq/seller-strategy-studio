// The name shown for the signed-in person. `profile` is null when `profiles` could not be read
// (specs/tanda-detalles-fede CA1), so the account's own data stands in.
type Person = {
  profile?: { full_name?: string | null } | null;
  user?: { email?: string | null; user_metadata?: Record<string, unknown> } | null;
};

export function personName(me: Person | null | undefined): string {
  if (!me) return "";
  const own = me.profile?.full_name?.trim();
  if (own) return own;
  if (me.profile) return "";
  const meta = me.user?.user_metadata?.full_name;
  if (typeof meta === "string" && meta.trim()) return meta.trim();
  return me.user?.email?.split("@")[0] ?? "";
}
