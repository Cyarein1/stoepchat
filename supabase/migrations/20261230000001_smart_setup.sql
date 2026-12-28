-- Smart set-up: the owner gives us a website, files, photos or text, we turn it
-- into facts, ask about contradictions and gaps, and the owner approves the result.
--
-- The bot never reads these tables. Approved facts are written to one document
-- per topic, so match_chunks and its "approved only" rule stay the only way in.

-- Where the owner is, so they can stop and carry on later.
alter table public.businesses add column setup_step text not null default 'collect'
  check (setup_step in ('collect', 'reading', 'questions', 'check', 'done'));

-- "facts" documents hold the approved facts of one topic.
alter table public.documents drop constraint documents_source_type_check;
alter table public.documents add constraint documents_source_type_check
  check (source_type in ('upload', 'qa', 'facts'));
alter table public.documents add column topic text;
alter table public.documents add constraint topic_matches_source_type
  check ((source_type = 'facts') = (topic is not null));
-- The owner stopped using it, or approved facts replaced it. Unlike a new
-- document it needs no decision, so it must not appear as "needs approval".
alter table public.documents add column is_set_aside boolean not null default false;
-- Not a partial index: "insert or update" cannot use one. Empty topics never clash.
create unique index documents_topic_idx on public.documents (business_id, topic);

-- One row per website page, file, photo or pasted text.
create table public.setup_sources (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('website', 'file', 'photo', 'text', 'document')),
  title text not null check (length(title) between 1 and 200),
  url text,
  storage_path text,
  -- Set when this is something the bot already uses. The facts then replace it.
  document_id uuid,
  -- The text we read. Emptied once the facts are out: we keep only what we need.
  content text,
  status text not null default 'waiting' check (status in ('waiting', 'read', 'understood', 'failed')),
  -- Why it failed, in words for the owner.
  problem text,
  -- "draft", or the year of an old document.
  concern text,
  created_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, document_id)
    references public.documents (business_id, id) on delete cascade
);

create table public.facts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  source_id uuid,
  topic text not null check (topic in (
    'about', 'services', 'prices', 'hours', 'location', 'contact',
    'booking', 'payment', 'refunds', 'policies', 'other'
  )),
  name text not null check (length(name) between 1 and 200),
  value text not null check (length(value) between 1 and 1000),
  -- The exact words it came from, and where. Both stay after the source is gone.
  quote text,
  source_label text not null,
  -- new: not approved yet. replaced: approved, but the owner chose something else
  -- in an unfinished set-up, so the bot keeps using it until they approve.
  status text not null default 'new' check (status in ('new', 'approved', 'replaced')),
  created_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, source_id)
    references public.setup_sources (business_id, id) on delete set null (source_id)
);
create index facts_topic_idx on public.facts (business_id, status, topic);

create table public.setup_questions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  source_id uuid,
  kind text not null check (kind in ('source', 'conflict', 'gap')),
  topic text,
  question text not null,
  hint text,
  -- For a conflict: [{ label, detail, factIds }].
  options jsonb not null default '[]',
  -- When one question covers many conflicts: the same conflicts, one by one.
  parts jsonb not null default '[]',
  position integer not null,
  status text not null default 'open' check (status in ('open', 'answered', 'skipped')),
  created_at timestamptz not null default now(),
  foreign key (business_id, source_id)
    references public.setup_sources (business_id, id) on delete cascade
);
create index setup_questions_open_idx on public.setup_questions (business_id, status, position);

-- The same security rule as every other table (see the row_level_security migration).
do $$
declare
  table_name text;
begin
  foreach table_name in array array['setup_sources', 'facts', 'setup_questions']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format(
      'create policy "Owners manage their own rows" on public.%I
         for all to authenticated
         using (public.owns_business(business_id))
         with check (public.owns_business(business_id))',
      table_name
    );
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('grant all on public.%I to service_role', table_name);
  end loop;
end;
$$;

-- Photos of price lists and screenshots. The browser turns them into JPEG first.
update storage.buckets
set allowed_mime_types = allowed_mime_types || array['image/jpeg']
where id = 'documents';
