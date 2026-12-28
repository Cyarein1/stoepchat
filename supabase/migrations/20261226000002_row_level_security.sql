-- Row Level Security: owners can only read and write their own business's rows.
--
-- Who can do what:
--   anon           nothing. Customers never talk to the database directly; the
--                  public chat goes through our server.
--   authenticated  (a signed-in owner) only rows of a business they own.
--   service_role   bypasses RLS. Server code only, never the browser.

-- True when the signed-in user owns the given business.
-- security invoker (the default) is deliberate: the lookup is itself subject
-- to the RLS policy on businesses, so this function grants no extra power.
create function public.owns_business(target_business_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.businesses b
    where b.id = target_business_id
      and b.owner_id = (select auth.uid())
  );
$$;
revoke execute on function public.owns_business(uuid) from public, anon;
grant execute on function public.owns_business(uuid) to authenticated, service_role;

alter table public.businesses enable row level security;

-- "using" filters rows that can be seen or changed; "with check" validates the
-- new version of a row, so an owner cannot hand a business to someone else.
create policy "Owners manage their own business"
  on public.businesses for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Every other table has the same rule, so apply it in a loop to avoid eight
-- near-identical copies drifting apart.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'documents', 'chunks', 'conversations', 'messages',
    'escalations', 'customers', 'jobs', 'review_requests'
  ]
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy "Owners manage their own rows" on public.%I
         for all to authenticated
         using (public.owns_business(business_id))
         with check (public.owns_business(business_id))',
      table_name
    );
  end loop;
end;
$$;

-- Table privileges are checked before RLS. Set them explicitly instead of
-- relying on Supabase's defaults, which differ between projects.
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
