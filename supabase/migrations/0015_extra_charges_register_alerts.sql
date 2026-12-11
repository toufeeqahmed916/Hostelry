-- ============================================================
-- 0015 — Extra charges, Hotel Eye register details, alerts (Phase 8 + 9)
-- ------------------------------------------------------------
-- 1. payments.extra_charges / extra_note: extra money the owner adds to a
--    tenant's month (gas, internet, a fine). It is already part of
--    payments.amount, so the Expo app shows the right total too.
-- 2. guests.father_name / home_address: for the Hotel Eye / police register.
-- 3. Alerts: notifications (the bell), notification_settings (which alerts,
--    quiet hours, language), notification_subscriptions (phones that get
--    push alerts), daily alerts at 09:00 PKT, and a 5-minute job that asks
--    the send-push Edge Function to deliver new alerts.
--
-- Additive and safe to run more than once. Needs pg_cron (already on since 0004).
-- Push delivery also needs pg_net and the send-push function: see
-- docs/PHASE8_9_REPORT.md. Without them, alerts still show in the bell.
-- ============================================================

-- ---------- 1. extra charges ----------
alter table public.payments add column if not exists extra_charges integer not null default 0;
alter table public.payments add column if not exists extra_note text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'payments_extra_charges_check') then
    alter table public.payments add constraint payments_extra_charges_check check (extra_charges >= 0);
  end if;
end $$;

-- ---------- 2. register details for guests ----------
alter table public.guests add column if not exists father_name text;
alter table public.guests add column if not exists home_address text;

-- ---------- 3. alerts ----------
create table if not exists public.notification_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dues boolean not null default true,          -- morning dues summary (includes overdue tenants)
  plan boolean not null default true,          -- plan ending soon
  requests boolean not null default true,      -- new Get access request (platform admins only)
  quiet_start smallint not null default 22 check (quiet_start between 0 and 23), -- PKT hour
  quiet_end smallint not null default 8 check (quiet_end between 0 and 23),
  language text not null default 'en' check (language in ('en', 'ur')),
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists idx_notification_subscriptions_user on public.notification_subscriptions(user_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  hostel_id uuid,
  kind text not null check (kind in ('dues', 'plan_expiry', 'access_request')),
  params jsonb not null default '{}',
  link text,
  dedupe_key text not null,
  read_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);
create index if not exists idx_notifications_unpushed on public.notifications(created_at) where pushed_at is null;

alter table public.notification_settings enable row level security;
alter table public.notification_subscriptions enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "own settings" on public.notification_settings;
create policy "own settings" on public.notification_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own subscriptions" on public.notification_subscriptions;
create policy "own subscriptions" on public.notification_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- People read their own alerts and mark them read. Only the database makes them.
drop policy if exists "own notifications read" on public.notifications;
create policy "own notifications read" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "own notifications mark read" on public.notifications;
create policy "own notifications mark read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, delete on public.notifications from anon, authenticated;
revoke update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke all on public.notification_settings, public.notification_subscriptions from anon;

-- Makes one alert, unless that person turned this kind off. Same dedupe key twice = one alert.
create or replace function public.notify(p_user uuid, p_hostel uuid, p_kind text, p_params jsonb, p_link text, p_dedupe text)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_on boolean := true;
begin
  select case p_kind when 'dues' then s.dues when 'plan_expiry' then s.plan when 'access_request' then s.requests else true end
    into v_on
  from public.notification_settings s where s.user_id = p_user;
  if v_on is false then return false; end if;

  insert into public.notifications (user_id, hostel_id, kind, params, link, dedupe_key)
  values (p_user, p_hostel, p_kind, coalesce(p_params, '{}'), p_link, p_dedupe)
  on conflict (user_id, dedupe_key) do nothing;
  return found;
end;
$$;
revoke all on function public.notify(uuid, uuid, text, jsonb, text, text) from public, anon, authenticated;

-- Who gets alerts about a hostel: its organization's members (all hostels or
-- this one), plus the old-style owner login whose id is the hostel id.
create or replace function public.hostel_recipients(p_hostel uuid)
returns setof uuid
language sql stable security definer
set search_path = public
as $$
  select m.user_id
  from public.hostels h
  join public.members m on m.organization_id = h.organization_id
  where h.id = p_hostel and (m.hostel_ids is null or p_hostel = any(m.hostel_ids))
  union
  select u.id from auth.users u where u.id = p_hostel;
$$;
revoke all on function public.hostel_recipients(uuid) from public, anon, authenticated;

-- Morning alerts (run by cron at 09:00 PKT). Returns how many alerts were made.
create or replace function public.queue_daily_alerts(p_today date default null)
returns integer
language plpgsql security definer
set search_path = public
as $$
declare
  v_today date := coalesce(p_today, public.pk_today());
  r record;
  u uuid;
  v_made integer := 0;
begin
  -- Rent dues: tenants whose due day has come and who still owe.
  for r in
    select h.id as hostel_id, h.name as hostel_name,
           count(*) filter (where d.due < v_today) as overdue,
           count(*) filter (where d.due = v_today) as due_today,
           coalesce(sum(d.owed), 0)::bigint as amount
    from public.hostels h
    join lateral (
      select public.rent_due_date(s.join_date, p.month, p.year) as due,
             p.amount - coalesce(p.paid_amount, 0) as owed
      from public.payments p
      join public.students s on s.id = p.student_id
      where p.hostel_id = h.id and s.active and not p.paid and not p.rolled_forward
        and p.amount > coalesce(p.paid_amount, 0)
    ) d on d.due <= v_today
    group by h.id, h.name
  loop
    for u in select * from public.hostel_recipients(r.hostel_id) loop
      if public.notify(u, r.hostel_id, 'dues',
           jsonb_build_object('hostel', r.hostel_name, 'overdue', r.overdue, 'today', r.due_today, 'amount', r.amount),
           '/', 'dues:' || r.hostel_id || ':' || v_today) then
        v_made := v_made + 1;
      end if;
    end loop;
  end loop;

  -- Plan ending in 7, 3 or 1 day(s), or today.
  for r in
    select o.id, coalesce(o.display_name, o.name) as org_name,
           ((o.plan_expires_at at time zone 'Asia/Karachi')::date - v_today) as days_left
    from public.organizations o
    where o.plan_expires_at is not null and o.status = 'active'
      and ((o.plan_expires_at at time zone 'Asia/Karachi')::date - v_today) in (7, 3, 1, 0)
  loop
    for u in select m.user_id from public.members m where m.organization_id = r.id and m.role = 'owner' loop
      if public.notify(u, null, 'plan_expiry', jsonb_build_object('name', r.org_name, 'days', r.days_left),
           '/renew', 'plan:' || r.id || ':' || v_today) then
        v_made := v_made + 1;
      end if;
    end loop;
  end loop;

  return v_made;
end;
$$;
revoke all on function public.queue_daily_alerts(date) from public, anon, authenticated;

-- New Get access request -> alert every platform admin.
create or replace function public.alert_new_access_request()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  a uuid;
begin
  for a in select user_id from public.platform_admins loop
    perform public.notify(a, null, 'access_request',
      jsonb_build_object('name', new.owner_name, 'hostel', new.hostel_names[1], 'city', new.city, 'kind', new.kind),
      '/admin', 'request:' || new.id);
  end loop;
  return new;
end;
$$;
drop trigger if exists access_requests_alert on public.access_requests;
create trigger access_requests_alert after insert on public.access_requests
  for each row execute function public.alert_new_access_request();

-- Where the send-push Edge Function lives. One row, filled in by the owner
-- (see the report). No policies: only the SQL Editor and server code can read it.
create table if not exists public.push_config (
  id boolean primary key default true check (id),
  function_url text not null,
  secret text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

-- Asks send-push to deliver new alerts. Does nothing until pg_net is on and
-- push_config is filled in, so this file runs fine before that.
create or replace function public.kick_push_sender()
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  c record;
begin
  if to_regnamespace('net') is null then return false; end if;
  select * into c from public.push_config limit 1;
  if not found then return false; end if;
  if not exists (select 1 from public.notifications where pushed_at is null and created_at > now() - interval '1 day') then
    return false;
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    using c.function_url,
          jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
          '{}'::jsonb;
  return true;
end;
$$;
revoke all on function public.kick_push_sender() from public, anon, authenticated;

-- Schedules (pg_cron uses UTC): 09:00 PKT = 04:00 UTC; push check every 5 minutes.
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('hostelry-daily-alerts', 'hostelry-push');
  perform cron.schedule('hostelry-daily-alerts', '0 4 * * *', 'select public.queue_daily_alerts();');
  perform cron.schedule('hostelry-push', '*/5 * * * *', 'select public.kick_push_sender();');
end;
$$;

-- ------------------------------------------------------------
-- Check (optional):
--   select jobname, schedule from cron.job where jobname like 'hostelry-%';
--   select public.queue_daily_alerts();   -- makes today's alerts now (once per day)
--   select kind, params, created_at, pushed_at from notifications order by created_at desc limit 10;
-- ------------------------------------------------------------
