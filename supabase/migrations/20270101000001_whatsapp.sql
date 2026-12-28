-- WhatsApp: which number belongs to which business, chats that arrive there,
-- and an inbox so that no message is lost or answered twice.

------------------------------------------------------------------------------
-- Connected numbers
------------------------------------------------------------------------------
create table public.whatsapp_accounts (
  business_id uuid primary key references public.businesses (id) on delete cascade,
  -- Meta's id for the number. Every incoming message names it.
  phone_number_id text not null unique check (phone_number_id ~ '^[0-9]{5,30}$'),
  -- As customers see it, for example "+27 11 555 0100".
  display_number text not null check (length(display_number) between 5 and 30),
  created_at timestamptz not null default now()
);
alter table public.whatsapp_accounts enable row level security;
create policy "Owners see their own number" on public.whatsapp_accounts
  for select to authenticated
  using (public.owns_business(business_id));
revoke all on public.whatsapp_accounts from anon, authenticated;
-- Read only. Otherwise an owner could claim another business's number.
grant select on public.whatsapp_accounts to authenticated;
grant all on public.whatsapp_accounts to service_role;

------------------------------------------------------------------------------
-- Chats
------------------------------------------------------------------------------
alter table public.conversations
  add column channel text not null default 'web' check (channel in ('web', 'whatsapp')),
  -- Meta's id for this customer at this business. A phone number can be hidden.
  add column whatsapp_user_id text,
  add column whatsapp_phone text,
  -- The name customers chose for themselves in WhatsApp.
  add column whatsapp_name text,
  -- WhatsApp only allows replies within 24 hours of this moment.
  add column last_customer_message_at timestamptz not null default now(),
  add constraint whatsapp_chats_have_a_customer
    check ((channel = 'whatsapp') = (whatsapp_user_id is not null)),
  add constraint only_whatsapp_chats_have_whatsapp_details
    check (channel = 'whatsapp' or (whatsapp_phone is null and whatsapp_name is null));

-- One chat per customer, as in WhatsApp itself.
create unique index conversations_whatsapp_customer_idx
  on public.conversations (business_id, whatsapp_user_id);

update public.conversations set last_customer_message_at = coalesce(
  (select max(messages.created_at) from public.messages
    where messages.conversation_id = conversations.id and messages.role = 'customer'),
  conversations.created_at
);

-- A WhatsApp chat never ends, so lists are sorted by the latest question.
drop index public.conversations_recent_idx;
create index conversations_recent_idx
  on public.conversations (business_id, last_customer_message_at desc);

create function private.note_customer_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- greatest(): Meta can deliver an older message late.
  update public.conversations
  set last_customer_message_at = greatest(last_customer_message_at, new.created_at)
  where id = new.conversation_id and business_id = new.business_id;
  return null;
end;
$$;
revoke execute on function private.note_customer_message() from public, anon, authenticated;
create trigger note_customer_message
  after insert on public.messages
  for each row when (new.role = 'customer')
  execute function private.note_customer_message();

alter table public.messages
  -- Meta's id for the message. Unique, so one message is never saved twice.
  add column whatsapp_id text unique,
  -- Meta told us it could not be delivered.
  add column is_undelivered boolean not null default false;

------------------------------------------------------------------------------
-- Questions for the owner
------------------------------------------------------------------------------
-- The 24 hours count from here. It starts again when a WhatsApp customer writes
-- back after we told them the team is late, because only then can we reply again.
alter table public.escalations add column waiting_since timestamptz not null default now();
update public.escalations set waiting_since = created_at;

------------------------------------------------------------------------------
-- Inbox
------------------------------------------------------------------------------
-- Messages are written here before we tell Meta we have them. If the server
-- stops halfway, the scheduled job finds them and tries again.
create table public.whatsapp_inbox (
  id text primary key, -- Meta's id. Meta can deliver a message more than once.
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id text not null,
  phone text,
  name text,
  -- False for photos, voice notes and other things the bot cannot read.
  is_text boolean not null,
  body text,
  sent_at timestamptz not null,
  received_at timestamptz not null default now(),
  claimed_at timestamptz,
  attempts integer not null default 0,
  processed_at timestamptz
);
create index whatsapp_inbox_waiting_idx
  on public.whatsapp_inbox (business_id, user_id) where processed_at is null;
-- No policies on purpose: only server code may touch this table.
alter table public.whatsapp_inbox enable row level security;
revoke all on public.whatsapp_inbox from anon, authenticated;
grant all on public.whatsapp_inbox to service_role;

-- Takes everything a customer is waiting on, for one worker only. People often
-- send one question in three messages, and this turns them into one question.
create function public.claim_whatsapp_messages(target_business_id uuid, target_user_id text)
returns setof public.whatsapp_inbox
language sql
security invoker
set search_path = ''
as $$
  update public.whatsapp_inbox
  set claimed_at = now(), attempts = attempts + 1
  where business_id = target_business_id
    and user_id = target_user_id
    and processed_at is null
    and attempts < 5
    -- An old claim means that worker stopped before it was done.
    and (claimed_at is null or claimed_at < now() - interval '5 minutes')
  returning *;
$$;
revoke execute on function public.claim_whatsapp_messages(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_whatsapp_messages(uuid, text) to service_role;

-- Meta repeats a message for up to 7 days, so ids are kept a little longer. The
-- text itself is removed as soon as the message is answered.
select cron.schedule(
  'clean-whatsapp-inbox', '27 3 * * *',
  $$ delete from public.whatsapp_inbox where received_at < now() - interval '8 days' $$
);
