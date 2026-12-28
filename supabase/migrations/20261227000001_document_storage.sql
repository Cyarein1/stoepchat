-- Private storage for uploaded documents.
--
-- Files go straight from the owner's phone to storage, not through our server,
-- because Vercel limits request bodies to about 4.5 MB. These policies are what
-- keeps that safe. Every path is <business id>/<document id>.<type>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  10 * 1024 * 1024,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain'
  ]
);

create policy "Owners manage files of their own business"
  on storage.objects for all to authenticated
  using (
    bucket_id = 'documents'
    and exists (
      select 1 from public.businesses b
      where b.owner_id = (select auth.uid())
        -- Compared as text: casting an odd folder name to uuid would error.
        -- "objects.name" is the file path. A bare "name" here would mean b.name.
        and b.id::text = (storage.foldername(objects.name))[1]
    )
  )
  with check (
    bucket_id = 'documents'
    and exists (
      select 1 from public.businesses b
      where b.owner_id = (select auth.uid())
        and b.id::text = (storage.foldername(objects.name))[1]
    )
  );
