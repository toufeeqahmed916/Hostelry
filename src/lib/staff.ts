import { supabase } from './supabase';
import { throwIfError, todayISO } from './errors';
import { createExpense, deleteExpense } from './expenses';
import { computeSalaryPayout, pendingAdvanceTotal } from '../domain/salary';
import type { SalaryPayment, Staff, StaffAdvance } from '../types';

const mapStaff = (s: any): Staff => ({
  id: s.id,
  hostelId: s.hostel_id,
  name: s.name,
  role: s.role,
  salary: s.salary,
  phone: s.phone ?? undefined,
  active: s.active,
  createdAt: s.created_at,
});

const mapAdvance = (row: any): StaffAdvance => ({
  id: row.id,
  hostelId: row.hostel_id,
  staffId: row.staff_id,
  amount: row.amount,
  dateGiven: row.date_given,
  notes: row.notes ?? undefined,
  settled: row.settled,
  settledDate: row.settled_date,
  expenseId: row.expense_id,
  createdAt: row.created_at,
});

// ---------- Staff ----------
export const getAllStaff = async (hostelId: string): Promise<Staff[]> => {
  const { data, error } = await supabase.from('staff').select('*').eq('hostel_id', hostelId).eq('active', true).order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapStaff);
};

export const createStaff = async (hostelId: string, s: Omit<Staff, 'id' | 'hostelId' | 'createdAt'>) => {
  const { error } = await supabase
    .from('staff')
    .insert({ hostel_id: hostelId, name: s.name, role: s.role, salary: s.salary, phone: s.phone, active: s.active });
  throwIfError(error);
};

export const updateStaff = async (staffId: string, s: Partial<Staff>) => {
  const payload: Record<string, unknown> = {};
  if (s.name !== undefined) payload.name = s.name;
  if (s.role !== undefined) payload.role = s.role;
  if (s.salary !== undefined) payload.salary = s.salary;
  if (s.phone !== undefined) payload.phone = s.phone;
  if (s.active !== undefined) payload.active = s.active;
  const { error } = await supabase.from('staff').update(payload).eq('id', staffId);
  throwIfError(error);
};

// Soft delete only (same as the Expo app): keeps salary and advance history.
export const deleteStaffMember = async (staffId: string) => {
  const { error } = await supabase.from('staff').update({ active: false }).eq('id', staffId);
  throwIfError(error);
};

// ---------- Advances ("peshgi") ----------
export const getAdvancesByStaff = async (hostelId: string, staffId: string, settled?: boolean): Promise<StaffAdvance[]> => {
  let query = supabase.from('staff_advances').select('*').eq('hostel_id', hostelId).eq('staff_id', staffId);
  if (settled !== undefined) query = query.eq('settled', settled);
  const { data, error } = await query.order('date_given', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapAdvance);
};

export const getPendingAdvanceTotal = async (hostelId: string, staffId: string): Promise<number> =>
  pendingAdvanceTotal(await getAdvancesByStaff(hostelId, staffId, false));

export const giveAdvance = async (hostelId: string, staffId: string, staffName: string, amount: number, notes?: string) => {
  const dateGiven = todayISO();
  const expense = await createExpense(hostelId, {
    category: 'Staff Advance',
    amount,
    description: `Advance for ${staffName}`,
    date: dateGiven,
    paid: true,
  });
  const { error } = await supabase
    .from('staff_advances')
    .insert({ hostel_id: hostelId, staff_id: staffId, amount, date_given: dateGiven, notes: notes ?? null, settled: false, expense_id: expense.id });
  throwIfError(error);
};

// ---------- Salaries ----------
export const getSalaryPayments = async (hostelId: string): Promise<SalaryPayment[]> => {
  const { data, error } = await supabase
    .from('salary_payments')
    .select('*, staff(name)')
    .eq('hostel_id', hostelId)
    .order('year', { ascending: false })
    .order('month', { ascending: false });
  throwIfError(error);
  return (data ?? []).map((sp: any) => ({
    id: sp.id,
    hostelId: sp.hostel_id,
    staffId: sp.staff_id,
    staffName: sp.staff?.name,
    month: sp.month,
    year: sp.year,
    amount: sp.amount,
    paid: sp.paid,
    paidDate: sp.paid_date,
    expenseId: sp.expense_id,
    createdAt: sp.created_at,
  }));
};

// Paying a salary deducts pending advances first, records the net amount as
// an expense, then marks those advances settled (same as the Expo app).
export const paySalary = async (hostelId: string, staffId: string, staffName: string, month: number, year: number, amount: number) => {
  const paidDate = todayISO();
  const pendingAdvances = await getAdvancesByStaff(hostelId, staffId, false);
  const { netAmount, description } = computeSalaryPayout(amount, pendingAdvances, staffName);

  const expense = await createExpense(hostelId, { category: 'Staff Salary', amount: netAmount, description, date: paidDate, paid: true });

  const { error } = await supabase.from('salary_payments').upsert(
    { hostel_id: hostelId, staff_id: staffId, month, year, amount, paid: true, paid_date: paidDate, expense_id: expense.id },
    { onConflict: 'staff_id,month,year' }
  );
  throwIfError(error);

  if (pendingAdvances.length > 0) {
    const { error: settleErr } = await supabase
      .from('staff_advances')
      .update({ settled: true, settled_date: paidDate })
      .eq('hostel_id', hostelId)
      .eq('staff_id', staffId)
      .eq('settled', false);
    throwIfError(settleErr);
  }
};

// Undo a salary payment: removes the linked expense, un-settles advances
// deducted that day, and clears the payment row.
export const unmarkSalaryPaid = async (
  salaryPaymentId: string,
  expenseId: string | null,
  hostelId?: string,
  staffId?: string,
  paidDate?: string | null
) => {
  if (expenseId) await deleteExpense(expenseId);

  if (hostelId && staffId && paidDate) {
    const { error } = await supabase
      .from('staff_advances')
      .update({ settled: false, settled_date: null })
      .eq('hostel_id', hostelId)
      .eq('staff_id', staffId)
      .eq('settled', true)
      .eq('settled_date', paidDate);
    throwIfError(error);
  }

  const { error } = await supabase.from('salary_payments').update({ paid: false, paid_date: null, expense_id: null }).eq('id', salaryPaymentId);
  throwIfError(error);
};
