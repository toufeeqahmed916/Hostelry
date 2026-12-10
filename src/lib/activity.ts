import { supabase } from './supabase';
import { throwIfError, isMissingInDatabase } from './errors';
import { describeActivity } from '../domain/activity';
import i18n from '../i18n';
import type { ActivityItem } from '../types';

// ============================================================
// Activity feed. Reads the activity_log table that database triggers fill
// (migration 0006). If that migration hasn't been run yet, falls back to
// building the feed from the other tables like before.
// ============================================================

const toItem = (id: string, action: string, title: string, amount: number | null | undefined, date: string): ActivityItem => {
  const look = describeActivity(action);
  return {
    id,
    type: action,
    title,
    // Shown in the current language; the stored title (with the person's name) stays as written.
    subtitle: i18n.t(`activity.types.${action}`, { defaultValue: look.subtitle }),
    amount: amount ?? undefined,
    date,
    icon: look.icon,
    iconColor: look.iconColor,
    iconBg: look.iconBg,
    sign: look.sign,
  };
};

// limit = 0 means "everything" (History page), capped at 500 rows.
export const getRecentActivity = async (hostelId: string, limit = 10): Promise<ActivityItem[]> => {
  const { data, error } = await supabase
    .from('activity_log')
    .select('id, action, title, amount, occurred_at')
    .eq('hostel_id', hostelId)
    .order('occurred_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit || 500);

  if (error && isMissingInDatabase(error)) return getDerivedActivity(hostelId, limit);
  throwIfError(error);
  return (data ?? []).map((r: any) => toItem(r.id, r.action, r.title, r.amount, r.occurred_at));
};

export const getFullActivity = (hostelId: string): Promise<ActivityItem[]> => getRecentActivity(hostelId, 0);

// ---------- Fallback: feed derived from the other tables (pre-0006) ----------
const getDerivedActivity = async (hostelId: string, limit: number): Promise<ActivityItem[]> => {
  const cap = limit || 500;
  const [payments, expenses, students, guests, rooms] = await Promise.all([
    supabase.from('payments').select('id, amount, paid_date, students(name)').eq('hostel_id', hostelId).eq('paid', true).order('paid_date', { ascending: false }).limit(cap),
    supabase.from('expenses').select('id, amount, category, description, date').eq('hostel_id', hostelId).order('date', { ascending: false }).limit(cap),
    supabase.from('students').select('id, name, created_at').eq('hostel_id', hostelId).order('created_at', { ascending: false }).limit(cap),
    supabase.from('guests').select('id, name, total_amount, check_in_date').eq('hostel_id', hostelId).order('check_in_date', { ascending: false }).limit(cap),
    supabase.from('rooms').select('id, name, created_at').eq('hostel_id', hostelId).order('created_at', { ascending: false }).limit(cap),
  ]);

  const items: ActivityItem[] = [
    ...(payments.data ?? []).map((p: any) => toItem(`rent-${p.id}`, 'rent_paid', i18n.t('activity.paidRent', { name: p.students?.name ?? i18n.t('activity.someone') }), p.amount, p.paid_date ?? '')),
    ...(expenses.data ?? []).map((e: any) =>
      e.category === 'Staff Salary'
        ? toItem(`exp-${e.id}`, 'salary_paid', e.description ?? i18n.t('activity.types.salary_paid'), e.amount, e.date)
        : toItem(`exp-${e.id}`, 'expense_added', `${e.category} expense`, e.amount, e.date)
    ),
    ...(students.data ?? []).map((s: any) => toItem(`student-${s.id}`, 'student_added', `${s.name} joined`, null, s.created_at)),
    ...(guests.data ?? []).map((g: any) => toItem(`guest-${g.id}`, 'guest_checked_in', `${g.name} checked in (guest)`, g.total_amount, g.check_in_date)),
    ...(rooms.data ?? []).map((r: any) => toItem(`room-${r.id}`, 'room_added', `Room ${r.name} added`, null, r.created_at)),
  ];

  const sorted = items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return limit ? sorted.slice(0, limit) : sorted;
};
