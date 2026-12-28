-- Core tables.
--
-- Two patterns are used throughout:
--   1. Every business-owned table carries business_id, so one simple Row Level
--      Security rule (next migration) can protect all of them.
--   2. Child rows reference their parent by (business_id, id), not just id.
--      This makes it impossible for a row in business A to point at a row in
--      business B, even if application code has a bug.

create extension if not exists vector with schema extensions;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  -- Used in public URLs (/chat/[slug]), so only URL-safe characters.
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  phone text,
  email text,
  hours text,
  google_review_url text,
  escalation_email text,
  bot_greeting text not null default 'Hi! How can I help you today?',
  is_live boolean not null default false,
  created_at timestamptz not null default now()
);
create index businesses_owner_id_idx on public.businesses (owner_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  source_type text not null check (source_type in ('upload', 'qa')),
  storage_path text,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  -- The bot may only use a document after the owner approves it.
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);

create table public.chunks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  document_id uuid not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  created_at timestamptz not null default now(),
  foreign key (business_id, document_id)
    references public.documents (business_id, id) on delete cascade
);
create index chunks_document_idx on public.chunks (business_id, document_id);
-- HNSW: fast approximate nearest-neighbour search using cosine distance.
-- match_chunks does not use it today (that migration explains why). It is here
-- for when one business has so much content that exact search gets slow.
create index chunks_embedding_idx on public.chunks
  using hnsw (embedding extensions.vector_cosine_ops);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  visitor_name text,
  visitor_email text,
  consent_to_contact boolean not null default false,
  status text not null default 'open' check (status in ('open', 'escalated', 'closed')),
  created_at timestamptz not null default now(),
  unique (business_id, id),
  -- POPIA: the database itself refuses contact details without consent.
  constraint contact_details_need_consent check (
    consent_to_contact or (visitor_name is null and visitor_email is null)
  )
);
create index conversations_recent_idx on public.conversations (business_id, created_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  business_id uuid not null,
  role text not null check (role in ('customer', 'bot', 'owner')),
  content text not null,
  -- Not a foreign key (Postgres has no array foreign keys): history must
  -- survive after the owner deletes the document an answer came from.
  source_chunk_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  foreign key (business_id, conversation_id)
    references public.conversations (business_id, id) on delete cascade
);
create index messages_conversation_idx on public.messages (business_id, conversation_id, created_at);

create table public.escalations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  conversation_id uuid not null,
  reason text not null,
  customer_question text not null,
  suggested_reply text,
  final_reply text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'edited', 'rejected', 'expired')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (business_id, conversation_id)
    references public.conversations (business_id, id) on delete cascade
);
create index escalations_queue_idx on public.escalations (business_id, status, created_at);
create index escalations_conversation_idx on public.escalations (business_id, conversation_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  email text not null,
  consent_review_requests boolean not null default false,
  opted_out boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, id)
);
-- One record per email per business, so adding the same person twice cannot
-- create a second record that ignores their opt-out.
create unique index customers_email_idx on public.customers (business_id, lower(email));

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  customer_id uuid not null,
  description text not null,
  status text not null default 'open' check (status in ('open', 'complete')),
  completed_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, customer_id)
    references public.customers (business_id, id) on delete cascade,
  constraint completed_at_matches_status check (
    (status = 'complete') = (completed_at is not null)
  )
);
create index jobs_customer_idx on public.jobs (business_id, customer_id);

create table public.review_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  job_id uuid not null,
  customer_id uuid not null,
  sent_at timestamptz,
  opt_out_token uuid not null unique default gen_random_uuid(),
  -- The "one request per job" rule, enforced even if two requests race.
  unique (business_id, job_id),
  foreign key (business_id, job_id)
    references public.jobs (business_id, id) on delete cascade,
  foreign key (business_id, customer_id)
    references public.customers (business_id, id) on delete cascade
);
create index review_requests_customer_idx on public.review_requests (business_id, customer_id);
