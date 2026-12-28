-- Sign-up by invitation, and agreeing to the terms.

-- Who may start a business. Server code only: owners cannot see or change it.
create table public.invitations (
  email text primary key check (email = lower(btrim(email)) and length(email) between 3 and 254),
  created_at timestamptz not null default now()
);
alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant all on public.invitations to service_role;

-- Everyone who already has an account keeps it.
insert into public.invitations (email)
select distinct lower(btrim(email)) from auth.users where email like '_%@_%'
on conflict do nothing;

-- Our sign-in page checks invitations too, but anybody can call Supabase's own
-- sign-in address with the public key. An account by itself can do nothing: only
-- a business can upload files and use the bot, which costs money. So this is the
-- place where the invitation really counts.
-- security definer, because owners may read neither invitations nor auth.users.
-- It only ever answers about the person who asks.
create function public.may_start_business()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.invitations i on i.email = lower(btrim(u.email))
    where u.id = (select auth.uid())
      -- Otherwise somebody could sign up with an address that is not theirs.
      and u.email_confirmed_at is not null
  ) and not exists (
    -- One business per account, so one invitation cannot pay for a hundred.
    select 1 from public.businesses b where b.owner_id = (select auth.uid())
  );
$$;
revoke execute on function public.may_start_business() from public, anon;
grant execute on function public.may_start_business() to authenticated, service_role;

-- "restrictive" means: on top of the rule that owners manage their own business.
create policy "Only invited people start a business"
  on public.businesses as restrictive for insert to authenticated
  with check (public.may_start_business());

-- Which version of the terms the owner agreed to, and when.
alter table public.businesses
  add column terms_version text,
  add column terms_accepted_at timestamptz;

-- The database sets the time, so it cannot be sent from a browser.
create function private.stamp_terms()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.terms_version is distinct from old.terms_version then
    new.terms_accepted_at := case when new.terms_version is null then null else now() end;
  else
    new.terms_accepted_at := old.terms_accepted_at;
  end if;
  return new;
end;
$$;
revoke execute on function private.stamp_terms() from public, anon, authenticated;
create trigger stamp_terms before insert or update on public.businesses
  for each row execute function private.stamp_terms();
