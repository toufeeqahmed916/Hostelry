import { supabase } from './supabase';
import type { ActivityItem } from '../types';

// ---------- Activity feed (derived, not a table) ----------
// limit=0 means "no limit" (used by the History page's full log).
export const getRecentActivity = async (hostelId: string, limit = 10): Promise<ActivityItem[]> => {
  const cap = limit || 500;
  const [payments, expenses, students, guests, rooms] = await Promise.all([
    supabase
      .from('payments')
      .select('id, amount, paid_date, students(name)')
      .eq('hostel_id', hostelId)
      .eq('paid', true)
      .order('paid_date', { ascending: false })
      .limit(cap),
    supabase.from('expenses').select('id, amount, category, description, date').eq('hostel_id', hostelId).order('date', { ascending: false }).limit(cap),
    supabase.from('students').select('id, name, created_at').eq('hostel_id', hostelId).order('created_at', { ascending: false }).limit(cap),
    supabase
      .from('guests')
      .select('id, name, total_amount, check_in_date')
      .eq('hostel_id', hostelId)
      .order('check_in_date', { ascending: false })
      .limit(cap),
    supabase.from('rooms').select('id, name, created_at').eq('hostel_id', hostelId).order('created_at', { ascending: false }).limit(cap),
  ]);

  const items: ActivityItem[] = [];

  (guests.data ?? []).forEach((g: any) => {
    items.push({
      id: `guest-${g.id}`,
      type: 'guest_added',
      title: `${g.name} checked in (guest)`,
      subtitle: 'Guest stay',
      amount: g.total_amount,
      date: g.check_in_date,
      icon: 'person_add',
      iconColor: '#000000',
      iconBg: '#F1EDEC',
    });
  });

  (rooms.data ?? []).forEach((r: any) => {
    items.push({
      id: `room-${r.id}`,
      type: 'room_added',
      title: `Room ${r.name} added`,
      subtitle: 'New room',
      date: r.created_at,
      icon: 'bed',
      iconColor: '#000000',
      iconBg: '#F1EDEC',
    });
  });

  (payments.data ?? []).forEach((p: any) => {
    items.push({
      id: `rent-${p.id}`,
      type: 'rent_paid',
      title: `${p.students?.name ?? 'Student'} paid rent`,
      subtitle: 'Rent payment',
      amount: p.amount,
      date: p.paid_date ?? '',
      icon: 'payments',
      iconColor: '#10B981',
      iconBg: '#ECFDF5',
    });
  });

  (expenses.data ?? []).forEach((e: any) => {
    items.push({
      id: `exp-${e.id}`,
      type: e.category === 'Staff Salary' ? 'salary_paid' : 'expense_added',
      title: e.category === 'Staff Salary' ? e.description ?? 'Salary paid' : `${e.category} expense`,
      subtitle: e.description ?? e.category,
      amount: e.amount,
      date: e.date,
      icon: e.category === 'Staff Salary' ? 'badge' : 'receipt_long',
      iconColor: '#EF4444',
      iconBg: '#FEF2F2',
    });
  });

  (students.data ?? []).forEach((s: any) => {
    items.push({
      id: `student-${s.id}`,
      type: 'student_added',
      title: `${s.name} joined`,
      subtitle: 'New student',
      date: s.created_at,
      icon: 'person_add',
      iconColor: '#000000',
      iconBg: '#F1EDEC',
    });
  });

  const sorted = items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return limit ? sorted.slice(0, limit) : sorted;
};

// Full, unfiltered activity log for the History page.
export const getFullActivity = (hostelId: string): Promise<ActivityItem[]> => getRecentActivity(hostelId, 0);
