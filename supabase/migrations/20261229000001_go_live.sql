-- Phase 4: the setup checklist, and erasing a customer's details (POPIA).

-- Ticks off "Test your bot". Test chats themselves are not saved.
alter table public.businesses add column bot_tested_at timestamptz;

------------------------------------------------------------------------------
-- Erasing a customer
------------------------------------------------------------------------------
-- An opt-out must outlive the customer's details, or adding them again would
-- start the emails again. So a one-way hash of the address stays behind. It is
-- made with the business id, so lists of different businesses cannot be matched.
create table private.erased_emails (
  business_id uuid not null references public.businesses (id) on delete cascade,
  email_hash text not null,
  primary key (business_id, email_hash)
);
alter table private.erased_emails enable row level security; -- Nobody but this file's functions.

create function private.email_hash(business_id uuid, email text)
returns text
language sql immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(business_id::text || ':' || lower(trim(email)), 'UTF8')), 'hex');
$$;
revoke execute on function private.email_hash(uuid, text) from public, anon, authenticated;

-- Deletes the customer with their jobs and review requests. Returns false when
-- there is no such customer in one of the caller's own businesses.
create function public.erase_customer(target_id uuid)
returns boolean
language plpgsql
security definer -- Owners may not delete emailed customers directly.
set search_path = ''
as $$
declare
  erased public.customers;
begin
  delete from public.customers
  using public.businesses
  where customers.id = target_id
    and businesses.id = customers.business_id
    and businesses.owner_id = (select auth.uid())
  returning customers.* into erased;
  if erased.id is null then
    return false;
  end if;

  insert into private.erased_emails (business_id, email_hash)
  values (erased.business_id, private.email_hash(erased.business_id, erased.email))
  on conflict do nothing;
  return true;
end;
$$;
revoke execute on function public.erase_customer(uuid) from public, anon;
grant execute on function public.erase_customer(uuid) to authenticated;

create function private.respect_erased_emails()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from private.erased_emails
    where erased_emails.business_id = new.business_id
      and erased_emails.email_hash = private.email_hash(new.business_id, new.email)
  ) then
    new.opted_out := true;
  end if;
  return new;
end;
$$;
revoke execute on function private.respect_erased_emails() from public, anon, authenticated;

create trigger respect_erased_emails
  before insert on public.customers
  for each row execute function private.respect_erased_emails();
