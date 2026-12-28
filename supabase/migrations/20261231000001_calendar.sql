-- The calendar: days that differ from the normal week. Normal hours stay in
-- "facts" (topic "hours"), and public holidays are worked out in code.

create table public.calendar_days (
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- A date in South Africa, without a time zone, so it can never shift by a day.
  day date not null,
  status text not null check (status in ('open', 'closed', 'full')),
  opens time,
  closes time,
  -- Customers can see this.
  note text check (length(note) between 1 and 200),
  created_at timestamptz not null default now(),
  -- One answer per day, so the bot can never find two that disagree.
  primary key (business_id, day),
  -- Only an open day has its own hours. A full day keeps the normal ones.
  constraint only_open_days_have_hours
    check ((status = 'open') = (opens is not null and closes is not null)),
  constraint hours_come_together check ((opens is null) = (closes is null))
);

-- The same security rule as every other table (see the row_level_security migration).
alter table public.calendar_days enable row level security;
create policy "Owners manage their own rows" on public.calendar_days
  for all to authenticated
  using (public.owns_business(business_id))
  with check (public.owns_business(business_id));
revoke all on public.calendar_days from anon, authenticated;
grant select, insert, update, delete on public.calendar_days to authenticated;
grant all on public.calendar_days to service_role;

-- An answer may come from the calendar alone, which has no document to point at.
alter table public.messages add column used_calendar boolean not null default false;
