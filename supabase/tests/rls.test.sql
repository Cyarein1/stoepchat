-- Access control: one owner must never see or change another owner's data.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- Two owners, each with one row in every table (created as the superuser).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'owner-b@example.test');

create function pg_temp.seed(owner uuid, biz uuid, biz_slug text) returns void language plpgsql as $$
declare doc uuid; convo uuid; cust uuid; job uuid; src uuid;
begin
  insert into public.businesses (id, owner_id, name, slug) values (biz, owner, biz_slug, biz_slug);
  insert into public.documents (business_id, title, source_type) values (biz, 'Prices', 'qa') returning id into doc;
  insert into public.chunks (business_id, document_id, content, embedding)
    values (biz, doc, 'text', array_fill(0.1::real, array[1536])::extensions.vector);
  insert into public.conversations (business_id) values (biz) returning id into convo;
  insert into public.messages (business_id, conversation_id, role, content) values (biz, convo, 'customer', 'hi');
  insert into public.escalations (business_id, conversation_id, reason, customer_question) values (biz, convo, 'refund', 'q');
  insert into public.customers (business_id, name, email) values (biz, 'Thandi', 'thandi@example.test') returning id into cust;
  insert into public.jobs (business_id, customer_id, description) values (biz, cust, 'Haircut') returning id into job;
  insert into public.review_requests (business_id, job_id, customer_id) values (biz, job, cust);
  insert into public.setup_sources (business_id, kind, title) values (biz, 'text', 'Notes') returning id into src;
  insert into public.facts (business_id, source_id, topic, name, value, source_label) values (biz, src, 'prices', 'Haircut', 'R120', 'Notes');
  insert into public.setup_questions (business_id, source_id, kind, question, position) values (biz, src, 'gap', 'q', 1);
  insert into public.calendar_days (business_id, day, status) values (biz, '2026-12-25', 'closed');
  insert into public.whatsapp_accounts (business_id, phone_number_id, display_number)
    values (biz, case biz_slug when 'salon-a' then '11111' else '22222' end, '+27 11 555 0100');
  insert into public.whatsapp_inbox (id, business_id, user_id, is_text, sent_at) values ('wamid.' || biz_slug, biz, 'ZA.1', true, now());
end $$;
select pg_temp.seed('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'salon-a');
select pg_temp.seed('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'plumber-b');

-- Catches a future table added without RLS.
select is_empty(
  $$ select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity $$,
  'every public table has RLS enabled'
);

-- Act as owner A.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select results_eq('select slug from public.businesses', array['salon-a'], 'A sees only their own business');

select results_eq(
  format('select count(*)::int, count(*) filter (where business_id = %L)::int from public.%I',
         '10000000-0000-0000-0000-00000000000a', t),
  'values (1, 1)',
  format('A sees only their own rows in %s', t)
) from unnest(array['documents','chunks','conversations','messages','escalations','customers','jobs','review_requests','setup_sources','facts','setup_questions','calendar_days','whatsapp_accounts']) t;

select is_empty(
  $$ update public.businesses set name = 'hacked' where slug = 'plumber-b' returning id $$,
  'A cannot update B''s business');
select is_empty(
  $$ delete from public.customers where business_id = '10000000-0000-0000-0000-00000000000b' returning id $$,
  'A cannot delete B''s customers');
select throws_ok(
  $$ insert into public.documents (business_id, title, source_type) values ('10000000-0000-0000-0000-00000000000b', 'x', 'qa') $$,
  '42501', null, 'A cannot insert into B''s business');
select throws_ok(
  $$ update public.businesses set owner_id = '00000000-0000-0000-0000-00000000000b' where slug = 'salon-a' $$,
  '42501', null, 'A cannot give their business to someone else');
select lives_ok(
  $$ update public.businesses set name = 'Salon A2' where slug = 'salon-a' $$,
  'A can update their own business');

-- Only the customer decides where emails go, so owners cannot set it.
select throws_ok(
  $$ update public.conversations set visitor_email = 'stranger@example.test', consent_to_contact = true $$,
  '42501', null, 'A cannot change where a customer''s emails go');
select throws_ok(
  $$ insert into public.conversations (business_id) values ('10000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'A cannot make up a conversation');
select throws_ok(
  $$ update public.escalations set customer_question = 'changed' $$,
  '42501', null, 'A cannot rewrite a customer''s question');
select throws_ok(
  $$ update public.messages set content = 'changed' $$,
  '42501', null, 'A cannot rewrite the chat history');
select results_eq(
  $$ with changed as (update public.escalations set status = 'rejected', final_reply = null, resolved_at = now() returning id)
     select count(*)::int from changed $$,
  array[1], 'A can resolve their own escalation, and only their own');

-- Act as an anonymous visitor.
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(format('select 1 from public.%I', t), '42501', null, format('anon cannot read %s', t))
from unnest(array['businesses','documents','chunks','conversations','messages','escalations','customers','jobs','review_requests','setup_sources','facts','setup_questions','calendar_days','whatsapp_accounts']) t;

-- Rules enforced by the schema itself, for every role.
reset role;
select throws_ok(
  $$ insert into public.chunks (business_id, document_id, content, embedding)
     select '10000000-0000-0000-0000-00000000000a', id, 'x', array_fill(0.1::real, array[1536])::extensions.vector
     from public.documents where business_id = '10000000-0000-0000-0000-00000000000b' $$,
  '23503', null, 'a chunk cannot belong to another business''s document');
select throws_ok(
  $$ insert into public.conversations (business_id, visitor_email) values ('10000000-0000-0000-0000-00000000000a', 'v@example.test') $$,
  '23514', null, 'contact details need consent');
select throws_ok(
  $$ insert into public.review_requests (business_id, job_id, customer_id) select business_id, job_id, customer_id from public.review_requests limit 1 $$,
  '23505', null, 'only one review request per job');

select throws_ok(
  $$ insert into public.facts (business_id, source_id, topic, name, value, source_label)
     select '10000000-0000-0000-0000-00000000000a', id, 'prices', 'x', 'x', 'x'
     from public.setup_sources where business_id = '10000000-0000-0000-0000-00000000000b' $$,
  '23503', null, 'a fact cannot come from another business''s source');

select * from finish();
rollback;
