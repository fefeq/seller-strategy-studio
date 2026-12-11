-- specs/o-005-invitaciones (D2, S1–S2): an invitation becomes a membership only when the invited address is verified.
-- Two `create or replace function` with the same signature, owner, security definer and search_path as 0002; no rows,
-- tables, triggers or existing grants change, so it is safe to run again.

-- 1. New users: profile only. Invitations are no longer turned into memberships (nor marked accepted) at sign-up,
--    before the address is verified. The on_auth_user_created trigger is untouched.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  return new;
end $$;

-- 2. Accept pending invites for the signed-in person. The address and its verification come from auth.users by
--    auth.uid(), never from the JWT; with no user, no address or no verification it returns 0 and writes nothing.
--    With a verified address it does exactly what 0002 did.
create or replace function public.accept_invites()
returns int language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); e text; n int := 0; first_org uuid;
begin
  if u is null then return 0; end if;
  select lower(au.email) into e from auth.users au where au.id = u and au.email_confirmed_at is not null;
  if e is null then return 0; end if;
  insert into public.org_members (org_id, user_id, role)
    select i.org_id, u, i.role from public.org_invites i
    where lower(i.email) = e and i.accepted_at is null
    on conflict (org_id, user_id) do nothing;
  get diagnostics n = row_count;
  select org_id into first_org from public.org_invites where lower(email) = e and accepted_at is null order by created_at limit 1;
  update public.org_invites set accepted_at = now() where lower(email) = e and accepted_at is null;
  update public.profiles set current_org_id = coalesce(current_org_id, first_org) where id = u;
  return n;
end $$;
revoke all on function public.accept_invites() from public, anon;
grant execute on function public.accept_invites() to authenticated;
