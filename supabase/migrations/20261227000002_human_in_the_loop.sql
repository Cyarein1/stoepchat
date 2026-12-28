-- Phase 2: customer chats, rate limits and the 24-hour expiry.

-- A visitor has no account, so this secret is what lets them continue their own
-- conversation. It is separate from id so internal ids are never sent out.
alter table public.conversations
  add column visitor_token uuid not null unique default gen_random_uuid();

-- Set when the owner has been emailed. If the server stops before sending, this
-- stays empty and the scheduled job below sends it instead.
alter table public.escalations add column owner_notified_at timestamptz;

-- What the scheduled job looks for.
create index escalations_pending_idx on public.escalations (created_at) where status = 'pending';

------------------------------------------------------------------------------
-- Rate limits
------------------------------------------------------------------------------
-- Counted in Postgres because serverless functions share no memory, so a
-- counter in the app would reset or differ from one request to the next.
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
-- No policies on purpose: only server code may touch this table.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Counts one use of a key. Returns false once it is over the limit. A single
-- statement, so simultaneous requests cannot slip past the count.
create function public.hit_rate_limit(limit_key text, max_hits integer, window_seconds integer)
returns boolean
language sql
security invoker
set search_path = ''
as $$
  insert into public.rate_limits as existing (key, window_start, hits)
  values (limit_key, now(), 1)
  on conflict (key) do update set
    hits = case
      when existing.window_start <= now() - make_interval(secs => window_seconds) then 1
      else existing.hits + 1
    end,
    window_start = case
      when existing.window_start <= now() - make_interval(secs => window_seconds) then now()
      else existing.window_start
    end
  returning hits <= max_hits;
$$;
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

------------------------------------------------------------------------------
-- Schedule
------------------------------------------------------------------------------
-- Postgres only keeps the time. Every 15 minutes it calls our app, which holds
-- the email code. (Vercel's free plan runs scheduled jobs once a day at most.)
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private; -- Not reachable through the API.

create function private.run_escalation_job()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  app_url text;
  cron_secret text;
begin
  -- Stored encrypted in Supabase Vault, never in this file. See the README.
  select decrypted_secret into app_url from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into cron_secret from vault.decrypted_secrets where name = 'cron_secret';
  if app_url is null or cron_secret is null then
    raise log 'run_escalation_job: app_url or cron_secret is not set in Vault';
    return;
  end if;

  perform net.http_post(
    url := app_url || '/api/cron/escalations',
    headers := jsonb_build_object('Authorization', 'Bearer ' || cron_secret),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function private.run_escalation_job() from public, anon, authenticated;

select cron.schedule('escalations', '*/15 * * * *', 'select private.run_escalation_job()');
select cron.schedule(
  'clean-rate-limits', '17 3 * * *',
  $$ delete from public.rate_limits where window_start < now() - interval '1 day' $$
);
