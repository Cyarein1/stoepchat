-- Phase 3: review requests that cannot be filtered, and opt-outs that stick.

alter table public.review_requests
  add column created_at timestamptz not null default now(),
  add column reminder_sent_at timestamptz,
  add constraint reminder_follows_request check (reminder_sent_at is null or sent_at is not null);

------------------------------------------------------------------------------
-- No review gating
------------------------------------------------------------------------------
-- The database creates the request, not the app and not the owner. Completing a
-- job for a customer who agreed always creates one, so there is no step where
-- anybody could leave out the unhappy customers.
create function private.create_review_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.review_requests (business_id, job_id, customer_id)
  select new.business_id, new.id, new.customer_id
  from public.customers
  where customers.business_id = new.business_id
    and customers.id = new.customer_id
    and customers.consent_review_requests
    and not customers.opted_out
  on conflict (business_id, job_id) do nothing; -- One request per job, ever.
  return new;
end;
$$;
revoke execute on function private.create_review_request() from public, anon, authenticated;

create trigger request_review_when_complete
  after insert or update of status on public.jobs
  for each row when (new.status = 'complete')
  execute function private.create_review_request();

------------------------------------------------------------------------------
-- What owners may change
------------------------------------------------------------------------------
-- No updates to customers: opted_out belongs to the customer, and changing an
-- email address would dodge an opt-out.
revoke insert, update on public.customers, public.jobs from authenticated;
grant insert (business_id, name, email, consent_review_requests) on public.customers to authenticated;
grant insert (business_id, customer_id, description) on public.jobs to authenticated;
grant update (status, completed_at) on public.jobs to authenticated;

-- Owners can see when requests went out, but not the customer's opt-out link.
revoke all on public.review_requests from authenticated;
grant select (id, business_id, job_id, customer_id, created_at, sent_at, reminder_sent_at)
  on public.review_requests to authenticated;

-- Deleting a customer and adding them again would forget their opt-out, and
-- break the opt-out link in emails they already have.
create policy "Keep customers who were emailed or opted out"
  on public.customers as restrictive for delete to authenticated
  using (
    not opted_out
    and not exists (
      select 1 from public.review_requests
      where review_requests.business_id = customers.business_id
        and review_requests.customer_id = customers.id
        and review_requests.sent_at is not null
    )
  );
create policy "Keep jobs with a sent request"
  on public.jobs as restrictive for delete to authenticated
  using (
    not exists (
      select 1 from public.review_requests
      where review_requests.business_id = jobs.business_id
        and review_requests.job_id = jobs.id
        and review_requests.sent_at is not null
    )
  );

------------------------------------------------------------------------------
-- Schedule
------------------------------------------------------------------------------
-- One function for every scheduled call, replacing run_escalation_job.
create function private.call_app(path text)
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
    raise log 'call_app: app_url or cron_secret is not set in Vault';
    return;
  end if;

  perform net.http_post(
    url := app_url || path,
    headers := jsonb_build_object('Authorization', 'Bearer ' || cron_secret),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function private.call_app(text) from public, anon, authenticated;

select cron.schedule('escalations', '*/15 * * * *', $$ select private.call_app('/api/cron/escalations') $$);
-- 06:05 to 16:05 UTC is 08:05 to 18:05 in South Africa: nobody wants a
-- reminder at three in the morning.
select cron.schedule('reviews', '5 6-16 * * *', $$ select private.call_app('/api/cron/reviews') $$);
drop function private.run_escalation_job();
