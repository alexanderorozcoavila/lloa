create type public.report_target_type as enum ('listing', 'user', 'inquiry');
create type public.report_status as enum ('pending', 'reviewed', 'resolved', 'dismissed');
create type public.interest_role as enum ('student', 'sponsor');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type public.report_target_type not null,
  target_id uuid not null,
  reason text not null,
  details text,
  status public.report_status not null default 'pending',
  resolution_note text,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_reports_status_created_at on public.reports (status, created_at desc);
create index idx_reports_reporter_id on public.reports (reporter_id);

create trigger set_reports_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id) on delete restrict,
  action text not null,
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index idx_audit_logs_target on public.audit_logs (target_type, target_id);

create table public.sponsorship_interest (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  role_type public.interest_role not null,
  full_name text not null,
  email text not null,
  city text not null default 'Alcoy',
  organization text,
  message text,
  consent_accepted boolean not null check (consent_accepted = true),
  created_at timestamptz not null default now()
);

create index idx_sponsorship_interest_created_at
  on public.sponsorship_interest (created_at desc);

alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.sponsorship_interest enable row level security;

revoke all on public.reports from public, anon, authenticated;
revoke all on public.audit_logs from public, anon, authenticated;
revoke all on public.sponsorship_interest from public, anon, authenticated;

grant select, insert, update on public.reports to authenticated;
grant select on public.audit_logs to authenticated;
grant insert on public.sponsorship_interest to anon, authenticated;
grant select on public.sponsorship_interest to authenticated;

create policy "Reporters and admins read reports"
on public.reports for select
to authenticated
using (reporter_id = auth.uid() or public.has_role('admin'));

create policy "Authenticated users report as themselves"
on public.reports for insert
to authenticated
with check (reporter_id = auth.uid());

create policy "Admins update reports"
on public.reports for update
to authenticated
using (public.has_role('admin'))
with check (public.has_role('admin'));

create policy "Admins read audit logs"
on public.audit_logs for select
to authenticated
using (public.has_role('admin'));

create policy "Visitors and users submit consented interest"
on public.sponsorship_interest for insert
to anon, authenticated
with check (
  consent_accepted = true
  and (user_id is null or user_id = auth.uid())
);

create policy "Admins and owners read sponsorship interest"
on public.sponsorship_interest for select
to authenticated
using (public.has_role('admin') or user_id = auth.uid());

create function public.admin_get_dashboard_metrics()
returns table (
  total_users bigint,
  active_listings bigint,
  open_inquiries bigint,
  pending_reports bigint,
  sponsorship_interests bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_role('admin') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.profiles),
    (select count(*) from public.listings where status = 'active'),
    (select count(*) from public.inquiries where status <> 'closed'),
    (select count(*) from public.reports where status = 'pending'),
    (select count(*) from public.sponsorship_interest);
end;
$$;

create function public.admin_moderate_listing(
  p_listing_id uuid,
  p_new_status public.listing_status,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  old_status public.listing_status;
  actor uuid := auth.uid();
begin
  if not public.has_role('admin') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_reason is null or char_length(trim(p_reason)) < 5 then
    raise exception 'A moderation reason of at least 5 characters is required'
      using errcode = '22023';
  end if;

  select status
  into old_status
  from public.listings
  where id = p_listing_id
  for update;

  if not found then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  update public.listings
  set status = p_new_status
  where id = p_listing_id;

  insert into public.audit_logs (
    actor_id, action, target_type, target_id, reason, metadata
  )
  values (
    actor,
    'moderate_listing',
    'listing',
    p_listing_id,
    trim(p_reason),
    jsonb_build_object('previous_status', old_status, 'new_status', p_new_status)
  );
end;
$$;

create function public.admin_resolve_report(
  p_report_id uuid,
  p_new_status public.report_status,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  old_status public.report_status;
  actor uuid := auth.uid();
  report_target_id uuid;
  report_target_type public.report_target_type;
begin
  if not public.has_role('admin') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_new_status not in ('resolved', 'dismissed')
    or p_note is null
    or char_length(trim(p_note)) < 5
  then
    raise exception 'Choose a final status and enter a resolution note'
      using errcode = '22023';
  end if;

  select status, target_id, target_type
  into old_status, report_target_id, report_target_type
  from public.reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  update public.reports
  set
    status = p_new_status,
    resolution_note = trim(p_note),
    resolved_by = actor
  where id = p_report_id;

  insert into public.audit_logs (
    actor_id, action, target_type, target_id, reason, metadata
  )
  values (
    actor,
    'resolve_report',
    'report',
    p_report_id,
    trim(p_note),
    jsonb_build_object(
      'target_type', report_target_type,
      'target_id', report_target_id,
      'previous_status', old_status,
      'new_status', p_new_status
    )
  );
end;
$$;

revoke all on function public.admin_get_dashboard_metrics() from public, anon;
revoke all on function public.admin_moderate_listing(uuid, public.listing_status, text) from public, anon;
revoke all on function public.admin_resolve_report(uuid, public.report_status, text) from public, anon;
grant execute on function public.admin_get_dashboard_metrics() to authenticated;
grant execute on function public.admin_moderate_listing(uuid, public.listing_status, text) to authenticated;
grant execute on function public.admin_resolve_report(uuid, public.report_status, text) to authenticated;