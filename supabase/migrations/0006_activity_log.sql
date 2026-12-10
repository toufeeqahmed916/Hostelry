-- ============================================================
-- 0006 — Activity log written by the database
-- ------------------------------------------------------------
-- Every important change (rent collected, tenant joined/left, expense,
-- guest check-in/out, room/staff changes) is recorded automatically by
-- triggers — whether it came from the website, the Expo app or the SQL
-- editor. The History page reads from here.
--
-- Logging never blocks a save: if writing the log fails, the save still
-- goes through (a warning is written to the database log instead).
--
-- Also copies existing history into the log once (safe to re-run).
-- ============================================================

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  actor_id uuid,                -- who did it (null = nightly job / SQL editor)
  action text not null,         -- e.g. rent_paid, student_added, expense_added
  entity_type text not null,    -- table name
  entity_id uuid,
  title text not null,          -- ready-to-show sentence, e.g. "Ali paid rent"
  amount integer,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  source_key text unique        -- only used to make the one-time copy re-runnable
);

create index if not exists idx_activity_hostel_time on public.activity_log(hostel_id, occurred_at desc);
create index if not exists idx_activity_org_time on public.activity_log(organization_id, occurred_at desc);

alter table public.activity_log enable row level security;

drop policy if exists "members read activity" on public.activity_log;
create policy "members read activity" on public.activity_log
  for select to authenticated using (public.can_access_hostel(hostel_id));
-- No insert/update/delete policies: only the triggers below write here.
revoke insert, update, delete on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

-- A business date (e.g. an expense dated last week) as a moment in time:
-- today's entries keep the exact time, older dates use midnight Pakistan time.
create or replace function public.pk_moment(p_date date)
returns timestamptz
language sql stable
as $$
  select case
    when p_date is null or p_date >= public.pk_today() then now()
    else (p_date::timestamp at time zone 'Asia/Karachi')
  end;
$$;

create or replace function public.write_activity(
  p_hostel_id uuid, p_action text, p_entity_type text, p_entity_id uuid,
  p_title text, p_amount integer default null, p_occurred_at timestamptz default now()
)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.activity_log (organization_id, hostel_id, actor_id, action, entity_type, entity_id, title, amount, occurred_at)
  select h.organization_id, p_hostel_id, auth.uid(), p_action, p_entity_type, p_entity_id, p_title, p_amount, coalesce(p_occurred_at, now())
  from public.hostels h
  where h.id = p_hostel_id;
exception when others then
  raise warning 'activity_log write failed (%): %', p_action, sqlerrm;
end;
$$;

revoke all on function public.write_activity(uuid, text, text, uuid, text, integer, timestamptz) from public, anon, authenticated;

-- ---------- one trigger function for all tables ----------
create or replace function public.log_activity()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_name text;
  v_diff integer;
begin
  if tg_table_name = 'payments' then
    select name into v_name from public.students where id = coalesce(new.student_id, old.student_id);
    v_name := coalesce(v_name, 'Student');
    if tg_op = 'INSERT' and coalesce(new.paid_amount, 0) > 0 then
      perform public.write_activity(new.hostel_id, 'rent_paid', 'payments', new.id, v_name || ' paid rent', new.paid_amount, public.pk_moment(new.paid_date));
    elsif tg_op = 'UPDATE' then
      v_diff := coalesce(new.paid_amount, 0) - coalesce(old.paid_amount, 0);
      if v_diff > 0 then
        perform public.write_activity(new.hostel_id, 'rent_paid', 'payments', new.id, v_name || ' paid rent', v_diff, public.pk_moment(new.paid_date));
      elsif v_diff < 0 then
        perform public.write_activity(new.hostel_id, 'rent_payment_undone', 'payments', new.id, v_name || '''s rent payment was undone', -v_diff, now());
      end if;
    end if;

  elsif tg_table_name = 'students' then
    if tg_op = 'INSERT' then
      perform public.write_activity(new.hostel_id, 'student_added', 'students', new.id, new.name || ' joined', new.rent, now());
    elsif tg_op = 'UPDATE' then
      if old.active and not new.active then
        perform public.write_activity(new.hostel_id, 'student_left', 'students', new.id, new.name || ' left the hostel', null, now());
      elsif not old.active and new.active then
        perform public.write_activity(new.hostel_id, 'student_reactivated', 'students', new.id, new.name || ' came back', null, now());
      end if;
      if new.rent is distinct from old.rent then
        perform public.write_activity(new.hostel_id, 'rent_changed', 'students', new.id, new.name || '''s rent changed', new.rent, now());
      end if;
      if new.room_id is distinct from old.room_id or new.bed is distinct from old.bed then
        perform public.write_activity(new.hostel_id, 'student_moved', 'students', new.id, new.name || ' moved to ' || new.bed, null, now());
      end if;
    elsif tg_op = 'DELETE' then
      perform public.write_activity(old.hostel_id, 'student_deleted', 'students', old.id, old.name || ' was deleted', null, now());
    end if;

  elsif tg_table_name = 'expenses' then
    if tg_op = 'INSERT' then
      perform public.write_activity(
        new.hostel_id,
        case new.category when 'Staff Salary' then 'salary_paid' when 'Staff Advance' then 'advance_given' else 'expense_added' end,
        'expenses', new.id,
        case when new.category in ('Staff Salary', 'Staff Advance') then coalesce(new.description, new.category) else new.category || ' expense' end,
        new.amount, public.pk_moment(new.date)
      );
    elsif tg_op = 'DELETE' then
      perform public.write_activity(
        old.hostel_id,
        case old.category when 'Staff Salary' then 'salary_undone' else 'expense_deleted' end,
        'expenses', old.id,
        case old.category when 'Staff Salary' then 'Salary payment undone' else old.category || ' expense deleted' end,
        old.amount, now()
      );
    end if;

  elsif tg_table_name = 'guests' then
    if tg_op = 'INSERT' then
      perform public.write_activity(new.hostel_id, 'guest_checked_in', 'guests', new.id, new.name || ' checked in (guest)', new.total_amount, public.pk_moment(new.check_in_date));
    elsif tg_op = 'UPDATE' and old.active and not new.active then
      perform public.write_activity(new.hostel_id, 'guest_checked_out', 'guests', new.id, new.name || ' checked out (guest)', null, now());
    elsif tg_op = 'DELETE' then
      perform public.write_activity(old.hostel_id, 'guest_deleted', 'guests', old.id, 'Guest record for ' || old.name || ' deleted', old.total_amount, now());
    end if;

  elsif tg_table_name = 'rooms' then
    if tg_op = 'INSERT' then
      perform public.write_activity(new.hostel_id, 'room_added', 'rooms', new.id, 'Room ' || new.name || ' added', null, now());
    elsif tg_op = 'DELETE' then
      perform public.write_activity(old.hostel_id, 'room_deleted', 'rooms', old.id, 'Room ' || old.name || ' deleted', null, now());
    end if;

  elsif tg_table_name = 'staff' then
    if tg_op = 'INSERT' then
      perform public.write_activity(new.hostel_id, 'staff_added', 'staff', new.id, new.name || ' joined staff (' || new.role || ')', new.salary, now());
    elsif tg_op = 'UPDATE' and old.active and not new.active then
      perform public.write_activity(new.hostel_id, 'staff_removed', 'staff', new.id, new.name || ' removed from staff', null, now());
    end if;
  end if;

  return coalesce(new, old);
exception when others then
  raise warning 'log_activity failed on %: %', tg_table_name, sqlerrm;
  return coalesce(new, old);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['payments', 'students', 'expenses', 'guests', 'rooms', 'staff']
  loop
    execute format('drop trigger if exists %1$s_activity on public.%1$I', t);
    execute format(
      'create trigger %1$s_activity after insert or update or delete on public.%1$I
         for each row execute function public.log_activity()',
      t
    );
  end loop;
end $$;

-- ============================================================
-- One-time copy of existing history (same items the old History page
-- showed). Re-running does not create duplicates.
-- ============================================================
insert into public.activity_log (organization_id, hostel_id, action, entity_type, entity_id, title, amount, occurred_at, source_key)
select h.organization_id, p.hostel_id, 'rent_paid', 'payments', p.id,
       coalesce(s.name, 'Student') || ' paid rent',
       coalesce(nullif(p.paid_amount, 0), p.amount),
       coalesce(p.paid_date::timestamp at time zone 'Asia/Karachi', p.created_at),
       'backfill:payment:' || p.id
from public.payments p
join public.hostels h on h.id = p.hostel_id
left join public.students s on s.id = p.student_id
where p.paid = true or coalesce(p.paid_amount, 0) > 0
on conflict (source_key) do nothing;

insert into public.activity_log (organization_id, hostel_id, action, entity_type, entity_id, title, amount, occurred_at, source_key)
select h.organization_id, e.hostel_id,
       case e.category when 'Staff Salary' then 'salary_paid' when 'Staff Advance' then 'advance_given' else 'expense_added' end,
       'expenses', e.id,
       case when e.category in ('Staff Salary', 'Staff Advance') then coalesce(e.description, e.category) else e.category || ' expense' end,
       e.amount,
       e.date::timestamp at time zone 'Asia/Karachi',
       'backfill:expense:' || e.id
from public.expenses e
join public.hostels h on h.id = e.hostel_id
on conflict (source_key) do nothing;

insert into public.activity_log (organization_id, hostel_id, action, entity_type, entity_id, title, amount, occurred_at, source_key)
select h.organization_id, s.hostel_id, 'student_added', 'students', s.id, s.name || ' joined', s.rent, s.created_at, 'backfill:student:' || s.id
from public.students s
join public.hostels h on h.id = s.hostel_id
on conflict (source_key) do nothing;

insert into public.activity_log (organization_id, hostel_id, action, entity_type, entity_id, title, amount, occurred_at, source_key)
select h.organization_id, g.hostel_id, 'guest_checked_in', 'guests', g.id, g.name || ' checked in (guest)', g.total_amount,
       g.check_in_date::timestamp at time zone 'Asia/Karachi', 'backfill:guest:' || g.id
from public.guests g
join public.hostels h on h.id = g.hostel_id
on conflict (source_key) do nothing;

insert into public.activity_log (organization_id, hostel_id, action, entity_type, entity_id, title, occurred_at, source_key)
select h.organization_id, r.hostel_id, 'room_added', 'rooms', r.id, 'Room ' || r.name || ' added', r.created_at, 'backfill:room:' || r.id
from public.rooms r
join public.hostels h on h.id = r.hostel_id
on conflict (source_key) do nothing;
