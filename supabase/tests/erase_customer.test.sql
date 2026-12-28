-- Erasing a customer removes their details but never their opt-out.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'owner-b@example.test');
insert into public.businesses (id, owner_id, name, slug) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'biz-a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'B', 'biz-b');
insert into public.customers (id, business_id, name, email, consent_review_requests) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Sipho', 'sipho@example.test', true);
insert into public.jobs (business_id, customer_id, description, status, completed_at) values
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 'Cut', 'complete', now());
update public.review_requests set sent_at = now() where business_id = '10000000-0000-0000-0000-00000000000a';

set local role anon;
select throws_ok($$ select public.erase_customer('20000000-0000-0000-0000-00000000000a') $$, '42501', null, 'visitors cannot erase anyone');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select ok(not public.erase_customer('20000000-0000-0000-0000-00000000000a'), 'another owner cannot erase the customer');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.customers), 1, 'the customer is still there');
select ok(public.erase_customer('20000000-0000-0000-0000-00000000000a'), 'the owner can erase a customer who was emailed');
select is((select count(*)::int from public.customers) + (select count(*)::int from public.jobs)
  + (select count(*)::int from public.review_requests), 0, 'their details, jobs and requests are gone');
select throws_ok('select * from private.erased_emails', '42501', null, 'owners cannot see the leftover codes');

insert into public.customers (business_id, name, email, consent_review_requests)
  values ('10000000-0000-0000-0000-00000000000a', 'Again', 'SIPHO@example.test', true);
select ok((select opted_out from public.customers), 'added again, they are already opted out');
insert into public.customers (business_id, name, email, consent_review_requests)
  values ('10000000-0000-0000-0000-00000000000a', 'New', 'new@example.test', true);
select ok((select not opted_out from public.customers where name = 'New'), 'other customers are not affected');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.customers (business_id, name, email, consent_review_requests)
  values ('10000000-0000-0000-0000-00000000000b', 'Sipho', 'sipho@example.test', true);
select ok((select not opted_out from public.customers), 'other businesses are not affected');

reset role;
select is((select count(*)::int from private.erased_emails where business_id = '10000000-0000-0000-0000-00000000000a' and email_hash like '%sipho%'), 0, 'the address itself is not kept');
select is((select length(email_hash) from private.erased_emails where business_id = '10000000-0000-0000-0000-00000000000a'), 64, 'only a one-way code is kept');

select * from finish();
rollback;
