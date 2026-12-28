-- WhatsApp: who may touch what, one chat per customer, and nothing done twice.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test');
insert into public.businesses (id, owner_id, name, slug) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'salon-a');
insert into public.conversations (id, business_id, channel, whatsapp_user_id, last_customer_message_at) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'whatsapp', 'ZA.1', '2026-12-20 08:00+00');

select throws_ok(
  $$ insert into public.conversations (business_id, channel, whatsapp_user_id)
     values ('10000000-0000-0000-0000-00000000000a', 'whatsapp', 'ZA.1') $$,
  '23505', null, 'a customer has one chat with a business');
select throws_ok(
  $$ insert into public.conversations (business_id, channel) values ('10000000-0000-0000-0000-00000000000a', 'whatsapp') $$,
  '23514', null, 'a WhatsApp chat has a customer');
select throws_ok(
  $$ insert into public.conversations (business_id, whatsapp_phone) values ('10000000-0000-0000-0000-00000000000a', '27820000000') $$,
  '23514', null, 'a website chat never has a phone number');

-- The 24 hours count from the customer's last message, not from ours.
insert into public.messages (business_id, conversation_id, role, content, created_at, whatsapp_id) values
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'customer', 'Hi', '2026-12-21 08:00+00', 'wamid.1'),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'bot', 'Hello', '2026-12-22 08:00+00', 'wamid.2'),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'customer', 'Late', '2026-12-19 08:00+00', 'wamid.3');
select is(last_customer_message_at, '2026-12-21 08:00+00'::timestamptz, 'only a newer customer message moves the window')
  from public.conversations where id = '20000000-0000-0000-0000-00000000000a';

-- The inbox
insert into public.whatsapp_inbox (id, business_id, user_id, is_text, body, sent_at) values
  ('m1', '10000000-0000-0000-0000-00000000000a', 'ZA.1', true, 'How much', now()),
  ('m2', '10000000-0000-0000-0000-00000000000a', 'ZA.1', true, 'for a Polo?', now()),
  ('m3', '10000000-0000-0000-0000-00000000000a', 'ZA.2', true, 'Hi', now());
select results_eq(
  $$ select id from public.claim_whatsapp_messages('10000000-0000-0000-0000-00000000000a', 'ZA.1') order by id $$,
  array['m1', 'm2'], 'a worker gets everything one customer sent');
select is_empty(
  $$ select id from public.claim_whatsapp_messages('10000000-0000-0000-0000-00000000000a', 'ZA.1') $$,
  'a second worker gets nothing');
update public.whatsapp_inbox set claimed_at = now() - interval '6 minutes' where id = 'm1';
update public.whatsapp_inbox set claimed_at = null, attempts = 5 where id = 'm2';
select results_eq(
  $$ select id from public.claim_whatsapp_messages('10000000-0000-0000-0000-00000000000a', 'ZA.1') $$,
  array['m1'], 'a stopped worker''s messages are tried again, but never forever');

-- As the owner
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok(
  $$ insert into public.whatsapp_accounts (business_id, phone_number_id, display_number)
     values ('10000000-0000-0000-0000-00000000000a', '999999', '+27 11 555 0100') $$,
  '42501', null, 'owners cannot claim a number');
select throws_ok('select * from public.whatsapp_inbox', '42501', null, 'owners cannot read the inbox');
select throws_ok(
  $$ select * from public.claim_whatsapp_messages('10000000-0000-0000-0000-00000000000a', 'ZA.1') $$,
  '42501', null, 'owners cannot take messages from the inbox');
select throws_ok(
  $$ update public.conversations set last_customer_message_at = now() $$,
  '42501', null, 'owners cannot pretend a customer just wrote');
select throws_ok(
  $$ update public.conversations set whatsapp_phone = '27820000000' $$,
  '42501', null, 'owners cannot send to another number');
select throws_ok(
  $$ insert into public.messages (business_id, conversation_id, role, content)
     values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'customer', 'x') $$,
  '42501', null, 'owners cannot write as the customer');
select lives_ok(
  $$ insert into public.messages (business_id, conversation_id, role, content, whatsapp_id)
     values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'owner', 'Yes', 'wamid.9') $$,
  'owners can save their reply');

select * from finish();
rollback;
