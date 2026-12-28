-- Rate limits, the schedule, and who may use them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select ok(public.hit_rate_limit('test', 2, 60), 'first use is allowed');
select ok(public.hit_rate_limit('test', 2, 60), 'second use is allowed');
select ok(not public.hit_rate_limit('test', 2, 60), 'third use is over the limit');
select ok(public.hit_rate_limit('other', 2, 60), 'keys are counted separately');
update public.rate_limits set window_start = now() - interval '61 seconds' where key = 'test';
select ok(public.hit_rate_limit('test', 2, 60), 'the count starts again after the window');

select results_eq(
  $$ select jobname from cron.job where jobname in ('escalations', 'clean-rate-limits') order by 1 $$,
  array['clean-rate-limits', 'escalations'], 'both jobs are scheduled');
select lives_ok($$ select private.call_app('/x') $$, 'the job is safe to run before it is configured');

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test');
insert into public.businesses (id, owner_id, name, slug)
  values ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'biz-a');
insert into public.conversations (business_id) select '10000000-0000-0000-0000-00000000000a' from generate_series(1, 2);
select is((select count(distinct visitor_token)::int from public.conversations
  where business_id = '10000000-0000-0000-0000-00000000000a'), 2, 'each conversation gets its own secret');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select throws_ok('select * from public.rate_limits', '42501', null, 'owners cannot read rate limits');
select throws_ok($$ select public.hit_rate_limit('x', 1, 1) $$, '42501', null, 'owners cannot use rate limits');
select throws_ok($$ select private.call_app('/x') $$, '42501', null, 'owners cannot run the job');
set local role anon;
select throws_ok($$ select public.hit_rate_limit('x', 1, 1) $$, '42501', null, 'visitors cannot use rate limits');

select * from finish();
rollback;
