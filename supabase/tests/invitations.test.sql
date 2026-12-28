-- Who may start a business, and what is written down about the terms.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'Invited@example.test', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'stranger@example.test', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'unconfirmed@example.test', null);
insert into public.invitations (email) values ('invited@example.test'), ('unconfirmed@example.test');
select throws_ok($$ insert into public.invitations (email) values ('Capital@example.test') $$, '23514', null,
  'an invitation is stored in small letters, so it is always found');

create function pg_temp.start_business(slug text, accepted timestamptz default null) returns void language sql as $$
  insert into public.businesses (owner_id, name, slug, terms_version, terms_accepted_at)
  values ((select auth.uid()), 'Test', slug, '2026-01-01', accepted);
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok($$ select pg_temp.start_business('stranger') $$, '42501', null, 'without an invitation there is no business');
select throws_ok($$ select * from public.invitations $$, '42501', null, 'owners cannot see who is invited');
select throws_ok($$ insert into public.invitations (email) values ('stranger@example.test') $$, '42501', null, 'nobody can invite themselves');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select throws_ok($$ select pg_temp.start_business('unconfirmed') $$, '42501', null, 'an address that is not confirmed does not count');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$ select pg_temp.start_business('invited', '2001-01-01') $$, 'an invited person can start a business');
select throws_ok($$ select pg_temp.start_business('second') $$, '42501', null, 'but only one');
select is((select terms_accepted_at from public.businesses where slug = 'invited'), now(), 'the database sets when the terms were accepted');
update public.businesses set name = 'New name', terms_accepted_at = '2001-01-01' where slug = 'invited';
select is((select terms_accepted_at from public.businesses where slug = 'invited'), now(), 'and nobody can change that');

-- Deleting an account removes everything that belongs to it.
reset role;
insert into public.conversations (business_id) select id from public.businesses where slug = 'invited';
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a1';
select is_empty($$ select 1 from public.businesses where slug = 'invited' $$, 'the business goes with the account');

set local role anon;
select throws_ok($$ select public.may_start_business() $$, '42501', null, 'visitors cannot ask');

select * from finish();
rollback;
