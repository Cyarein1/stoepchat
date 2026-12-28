-- Retrieval: only this business, only approved and ready documents, only
-- results above the threshold, best first.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

-- A vector pointing between axis 1 and axis 2. Its cosine similarity to
-- axis 1 is exactly the number passed in, so expected results are easy to read.
create function pg_temp.vec(similarity float) returns extensions.vector language sql as $$
  select (array[similarity, sqrt(1 - similarity ^ 2)] || array_fill(0::float, array[1534]))::extensions.vector;
$$;

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.test'),
                                          ('00000000-0000-0000-0000-00000000000b', 'owner-b@example.test');
insert into public.businesses (id, owner_id, name, slug) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'A', 'biz-a'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'B', 'biz-b');
insert into public.documents (id, business_id, title, source_type, status, approved) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-00000000000a', 'Good', 'qa', 'ready', true),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-00000000000a', 'Unapproved', 'qa', 'ready', false),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-00000000000a', 'Processing', 'upload', 'processing', true),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-00000000000a', 'Failed', 'upload', 'failed', true),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'Other business', 'qa', 'ready', true);
insert into public.chunks (business_id, document_id, content, embedding) values
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'close',  pg_temp.vec(0.8)),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'closest', pg_temp.vec(0.9)),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'far',    pg_temp.vec(0.3)),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 'unapproved', pg_temp.vec(1)),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003', 'processing', pg_temp.vec(1)),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000004', 'failed', pg_temp.vec(1));
-- Business B has 500 better matches, to crowd A out of the index's first pass.
insert into public.chunks (business_id, document_id, content, embedding)
select '10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', 'other', pg_temp.vec(0.99)
from generate_series(1, 500);

prepare search(int, float) as
  select content from public.match_chunks('10000000-0000-0000-0000-00000000000a', pg_temp.vec(1), $1, $2);

select results_eq('execute search(5, 0.75)', array['closest', 'close'],
  'returns only this business''s approved, ready chunks above the threshold, best first');
select results_eq('execute search(1, 0.75)', array['closest'], 'respects match_count');
select is_empty('execute search(5, 0.95)', 'returns nothing when nothing is similar enough');

-- Same search, but forced through the vector index.
set local enable_seqscan = off;
set local enable_bitmapscan = off;
set local enable_sort = off;
select results_eq('execute search(5, 0.75)', array['closest', 'close'],
  'still finds a small business''s chunks when a bigger one dominates the index');

-- Owner B asks for business A's chunks.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty(
  $$ select * from public.match_chunks('10000000-0000-0000-0000-00000000000a',
       (array[1::float] || array_fill(0::float, array[1535]))::extensions.vector, 5, 0) $$,
  'an owner cannot search another business');

select * from finish();
rollback;
