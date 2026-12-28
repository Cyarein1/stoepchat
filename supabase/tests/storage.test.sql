-- Uploaded files: owners reach only their own business's folder.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'owner-b@example.test');
insert into public.businesses (id, owner_id, name, slug) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'biz-a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'B', 'biz-b');
insert into storage.objects (bucket_id, name) values
  ('documents', '10000000-0000-0000-0000-00000000000a/a.pdf'),
  ('documents', '10000000-0000-0000-0000-00000000000b/b.pdf');

select is((select public from storage.buckets where id = 'documents'), false, 'the bucket is private');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select results_eq(
  $$ select name from storage.objects where bucket_id = 'documents' $$,
  array['10000000-0000-0000-0000-00000000000a/a.pdf'], 'A sees only their own files');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', '10000000-0000-0000-0000-00000000000a/new.pdf') $$,
  'A can upload to their own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', '10000000-0000-0000-0000-00000000000b/x.pdf') $$,
  '42501', null, 'A cannot upload to B''s folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('documents', 'not-a-uuid/x.pdf') $$,
  '42501', null, 'an odd folder name is refused, not an error');

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is_empty($$ select name from storage.objects where bucket_id = 'documents' $$, 'anon sees no files');

select * from finish();
rollback;
