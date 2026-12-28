-- Review rules the database enforces: no gating, one request per job, opt-outs stick.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test');
insert into public.businesses (id, owner_id, name, slug)
  values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'biz-a');
insert into public.customers (id, business_id, name, email, consent_review_requests, opted_out) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', 'Agreed', 'agreed@example.test', true, false),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000a', 'No consent', 'no@example.test', false, false),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000a', 'Opted out', 'out@example.test', true, true),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-00000000000a', 'Typo', 'typo@example.test', true, false);
insert into public.jobs (id, business_id, customer_id, description)
  select ('30000000-0000-0000-0000-00000000000' || n)::uuid, '10000000-0000-0000-0000-00000000000a',
         ('20000000-0000-0000-0000-00000000000' || n)::uuid, 'Job' from generate_series(1, 4) n;

-- Everything below is done as the owner.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is_empty('select id from public.review_requests', 'open jobs have no request');
update public.jobs set status = 'complete', completed_at = now()
  where id <> '30000000-0000-0000-0000-000000000004';
select results_eq('select customer_id from public.review_requests',
  array['20000000-0000-0000-0000-000000000001'::uuid],
  'completing a job creates a request only for the customer who agreed and has not opted out');

update public.jobs set status = 'open', completed_at = null where id = '30000000-0000-0000-0000-000000000001';
update public.jobs set status = 'complete', completed_at = now() where id = '30000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.review_requests), 1, 'completing a job again does not create a second request');

select throws_ok($$ insert into public.review_requests (business_id, job_id, customer_id) values ('10000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000004') $$,
  '42501', null, 'an owner cannot create a request');
select throws_ok('delete from public.review_requests', '42501', null, 'an owner cannot remove a request, for example for an unhappy customer');
select throws_ok('update public.review_requests set sent_at = null', '42501', null, 'an owner cannot have a request sent twice');
select throws_ok('select opt_out_token from public.review_requests', '42501', null, 'an owner cannot see the opt-out link');
select throws_ok('update public.customers set opted_out = false', '42501', null, 'an owner cannot undo an opt-out');
select throws_ok($$ update public.customers set email = 'new@example.test' $$, '42501', null, 'an owner cannot dodge an opt-out by changing the email');
select throws_ok($$ insert into public.customers (business_id, name, email, consent_review_requests) values ('10000000-0000-0000-0000-00000000000a', 'Again', 'OUT@example.test', true) $$,
  '23505', null, 'an opted-out customer cannot be added again');
select throws_ok($$ insert into public.jobs (business_id, customer_id, description, status, completed_at) values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'x', 'complete', now()) $$,
  '42501', null, 'new jobs start open');

select is_empty($$ delete from public.customers where name = 'Opted out' returning id $$, 'an opted-out customer cannot be deleted');
select isnt_empty($$ delete from public.customers where name = 'Typo' returning id $$, 'a customer added by mistake can be deleted');

reset role;
update public.review_requests set sent_at = now();
set local role authenticated;
select is_empty($$ delete from public.jobs where id = '30000000-0000-0000-0000-000000000001' returning id $$, 'a job with a sent request cannot be deleted');
select is_empty($$ delete from public.customers where name = 'Agreed' returning id $$, 'a customer who was emailed cannot be deleted, so the opt-out link keeps working');
select throws_ok($$ select private.call_app('/x') $$, '42501', null, 'owners cannot call the schedule');

reset role;
select throws_ok('update public.review_requests set sent_at = null, reminder_sent_at = now()', '23514', null, 'no reminder without a request');
select throws_ok($$ insert into public.review_requests (business_id, job_id, customer_id) select business_id, job_id, customer_id from public.review_requests $$,
  '23505', null, 'one request per job, even for the server');
select is((select schedule from cron.job where jobname = 'reviews'), '5 6-16 * * *', 'reminders go out in the daytime');

select * from finish();
rollback;
