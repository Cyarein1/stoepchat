-- Finds the pieces of a business's approved information closest in meaning to
-- a customer's question. This is the only way the bot retrieves information.
--
-- WHY IT DOES NOT USE THE VECTOR INDEX: chunks_embedding_idx searches all
-- businesses at once, approximately, and filters by business afterwards. When
-- tested, a small business next to a large one got 1 of its 5 matching chunks
-- back, even with pgvector's iterative scan on. A missed chunk means the bot
-- cannot answer something the owner did tell it. So we first narrow to one
-- business (fast, normal index), then compare every chunk it has. That is
-- exact, and quick because one business has at most a few thousand chunks.
-- "materialized" is what forces that order.
--
-- The "match_chunks." prefix means "the parameter", because the tables have a
-- column called business_id too.
create function public.match_chunks(
  business_id uuid,
  query_embedding extensions.vector(1536),
  match_count integer,
  min_similarity double precision
)
returns table (
  id uuid,
  document_id uuid,
  document_title text,
  content text,
  similarity double precision
)
language sql
stable
-- security invoker (the default): a signed-in owner is still limited by RLS.
security invoker
set search_path = public, extensions
as $$
  with candidates as materialized (
    select
      c.id,
      c.document_id,
      d.title as document_title,
      c.content,
      -- <=> is cosine distance (0 = same direction), so similarity = 1 - distance.
      1 - (c.embedding <=> match_chunks.query_embedding) as similarity
    from public.chunks c
    join public.documents d
      on d.id = c.document_id
     and d.business_id = c.business_id
    where c.business_id = match_chunks.business_id
      and d.approved
      and d.status = 'ready'
  )
  select id, document_id, document_title, content, similarity
  from candidates
  where similarity >= match_chunks.min_similarity
  order by similarity desc
  limit least(greatest(match_chunks.match_count, 0), 50);
$$;

revoke execute on function
  public.match_chunks(uuid, extensions.vector, integer, double precision) from public, anon;
grant execute on function
  public.match_chunks(uuid, extensions.vector, integer, double precision) to authenticated, service_role;
