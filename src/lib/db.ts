import { supabase } from './supabase';
import { ActivityItem, Expense, Guest, Payment, Room, SalaryPayment, Staff, StaffAdvance, Student } from '../types';

// ============================================================
// All reads/writes go through here. Every query is automatically
// scoped to the caller's own hostel by Supabase Row Level Security
// (see supabase/schema.sql), but we also pass hostel_id explicitly
// on writes so the intent is always clear in the code.
// ============================================================

const throwIfError = (error: any) => {
  if (error) throw new Error(error.message);
};

// ---------- Rooms ----------
export const getAllRooms = async (hostelId: string): Promise<Room[]> => {
  const { data, error } = await supabase.from('rooms').select('*').eq('hostel_id', hostelId).order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapRoom);
};

// ---------- Hostel profile ----------
export const updateHostel = async (hostelId: string, fields: { name?: string; ownerName?: string; phone?: string }) => {
  const payload: Record<string, unknown> = {};
  if (fields.name !== undefined) payload.name = fields.name;
  if (fields.ownerName !== undefined) payload.owner_name = fields.ownerName;
  if (fields.phone !== undefined) payload.phone = fields.phone;
  const { error } = await supabase.from('hostels').update(payload).eq('id', hostelId);
  throwIfError(error);
};

// ---------- App settings (shared key/value store with the mobile app) ----------
// Same `app_settings` table the mobile app uses for owner/hostel
// profile display — editing your profile on one app is reflected on
// the other. `hostels.name/owner_name/phone` remain the record used
// for account activation; these are the live "how the app greets you"
// values, matching the mobile app's own split.
export const saveSetting = async (hostelId: string, key: string, value: string) => {
  const { error } = await supabase.from('app_settings').upsert({ hostel_id: hostelId, key, value }, { onConflict: 'hostel_id,key' });
  throwIfError(error);
};

export const getSetting = async (hostelId: string, key: string): Promise<string | null> => {
  const { data, error } = await supabase.from('app_settings').select('value').eq('hostel_id', hostelId).eq('key', key).maybeSingle();
  throwIfError(error);
  return data?.value ?? null;
};

export const saveOwner = async (hostelId: string, owner: { name: string; hostelName: string; phone: string }) => {
  await saveSetting(hostelId, 'ownerName', owner.name);
  await saveSetting(hostelId, 'hostelName', owner.hostelName);
  await saveSetting(hostelId, 'ownerPhone', owner.phone);
  await saveSetting(hostelId, 'onboardingDone', 'true');
};

export const getOwner = async (hostelId: string): Promise<{ name: string; hostelName: string; phone: string } | null> => {
  const done = await getSetting(hostelId, 'onboardingDone');
  if (!done) return null;
  return {
    name: (await getSetting(hostelId, 'ownerName')) ?? '',
    hostelName: (await getSetting(hostelId, 'hostelName')) ?? '',
    phone: (await getSetting(hostelId, 'ownerPhone')) ?? '',
  };
};

export const isOnboardingDone = async (hostelId: string): Promise<boolean> => (await getSetting(hostelId, 'onboardingDone')) === 'true';

export const createRoom = async (hostelId: string, room: Omit<Room, 'id' | 'hostelId' | 'createdAt'>) => {
  const { error } = await supabase.from('rooms').insert({
    hostel_id: hostelId,
    name: room.name,
    beds: room.beds,
    floor: room.floor,
    type: room.type,
    branch: room.branch,
    notes: room.notes,
  });
  throwIfError(error);
};

export const updateRoom = async (roomId: string, room: Partial<Room>) => {
  const { error } = await supabase
    .from('rooms')
    .update({ name: room.name, beds: room.beds, floor: room.floor, type: room.type, branch: room.branch, notes: room.notes })
    .eq('id', roomId);
  throwIfError(error);
};

export const deleteRoom = async (roomId: string) => {
  const { error } = await supabase.from('rooms').delete().eq('id', roomId);
  throwIfError(error);
};

const mapRoom = (r: any): Room => ({
  id: r.id,
  hostelId: r.hostel_id,
  name: r.name,
  beds: r.beds,
  floor: r.floor,
  type: r.type,
  branch: r.branch,
  notes: r.notes ?? undefined,
  createdAt: r.created_at,
});

// ---------- Students ----------
export const getAllStudents = async (hostelId: string): Promise<Student[]> => {
  const { data, error } = await supabase
    .from('students')
    .select('*, rooms(name)')
    .eq('hostel_id', hostelId)
    .order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapStudent);
};

export const createStudent = async (hostelId: string, s: Omit<Student, 'id' | 'hostelId' | 'createdAt' | 'roomName'>) => {
  const { error } = await supabase.from('students').insert({
    hostel_id: hostelId,
    name: s.name,
    cnic: s.cnic,
    phone: s.phone,
    room_id: s.roomId,
    bed: s.bed,
    rent: s.rent,
    join_date: s.joinDate,
    active: s.active,
    pay_method: s.payMethod,
    notes: s.notes,
  });
  throwIfError(error);
};

export const updateStudent = async (studentId: string, s: Partial<Student>) => {
  const payload: Record<string, unknown> = {};
  if (s.name !== undefined) payload.name = s.name;
  if (s.cnic !== undefined) payload.cnic = s.cnic;
  if (s.phone !== undefined) payload.phone = s.phone;
  if (s.roomId !== undefined) payload.room_id = s.roomId;
  if (s.bed !== undefined) payload.bed = s.bed;
  if (s.rent !== undefined) payload.rent = s.rent;
  if (s.joinDate !== undefined) payload.join_date = s.joinDate;
  if (s.payMethod !== undefined) payload.pay_method = s.payMethod;
  if (s.notes !== undefined) payload.notes = s.notes;
  const { error } = await supabase.from('students').update(payload).eq('id', studentId);
  throwIfError(error);
};

// Mirrors the mobile app's syncCurrentMonthRentIfUnpaid: if the student's
// rent changes and their current-month payment hasn't been paid yet,
// update that payment's amount too — otherwise the "amount due" badge
// keeps showing the old rent until next month's cycle regenerates it.
export const syncCurrentMonthRentIfUnpaid = async (
  hostelId: string,
  studentId: string,
  month: number,
  year: number,
  newRent: number
) => {
  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  if (existing && !existing.paid) {
    const { error } = await supabase.from('payments').update({ amount: newRent }).eq('id', existing.id);
    throwIfError(error);
  }
};

// Deactivating a student auto-captures the calendar month/year they
// left, so past revenue for months they were present never changes.
export const deactivateStudent = async (studentId: string) => {
  const today = new Date();
  const { error } = await supabase
    .from('students')
    .update({ active: false, left_month: today.getMonth() + 1, left_year: today.getFullYear() })
    .eq('id', studentId);
  throwIfError(error);
};

export const reactivateStudent = async (studentId: string) => {
  const { error } = await supabase
    .from('students')
    .update({ active: true, left_month: null, left_year: null })
    .eq('id', studentId);
  throwIfError(error);
};

// Note: there is deliberately no deleteStudent() here — the app never
// hard-deletes a student (it would also cascade-delete their payment
// history). "Mark as left" (deactivateStudent) is the only way a
// student leaves, and it preserves every past month's revenue forever.

const mapStudent = (s: any): Student => ({
  id: s.id,
  hostelId: s.hostel_id,
  name: s.name,
  cnic: s.cnic ?? undefined,
  phone: s.phone ?? undefined,
  roomId: s.room_id,
  roomName: s.rooms?.name,
  bed: s.bed,
  rent: s.rent,
  joinDate: s.join_date,
  active: s.active,
  leftMonth: s.left_month,
  leftYear: s.left_year,
  payMethod: s.pay_method,
  notes: s.notes ?? undefined,
  createdAt: s.created_at,
});

// ---------- Payments (rent) ----------
export const getPaymentForMonth = async (
  hostelId: string,
  studentId: string,
  month: number,
  year: number
): Promise<Payment | null> => {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('hostel_id', hostelId)
    .eq('student_id', studentId)
    .eq('month', month)
    .eq('year', year)
    .maybeSingle();
  throwIfError(error);
  return data ? mapPayment(data) : null;
};

// Marks a payment fully paid (the simple "Mark as Paid" button).
export const markPaymentPaid = async (paymentId: string, paid: boolean, amount?: number) => {
  let paidAmount = 0;
  if (paid) {
    if (amount !== undefined) {
      paidAmount = amount;
    } else {
      const { data } = await supabase.from('payments').select('amount').eq('id', paymentId).maybeSingle();
      paidAmount = data?.amount ?? 0;
    }
  }
  const { error } = await supabase
    .from('payments')
    .update({ paid, paid_date: paid ? new Date().toISOString().slice(0, 10) : null, paid_amount: paidAmount })
    .eq('id', paymentId);
  throwIfError(error);
};

// Records a partial (or full) collection against a month's rent —
// e.g. student pays half now. `paid` only flips true once the full
// amount has been collected; the shortfall stays open and gets rolled
// into next month's due amount the next time payments are generated.
export const recordPartialPayment = async (
  hostelId: string,
  studentId: string,
  month: number,
  year: number,
  amount: number,
  collectedAmount: number,
  paidDate: string,
  promiseDate?: string | null
) => {
  const isFull = collectedAmount >= amount;
  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  const payload = { paid: isFull, paid_amount: collectedAmount, paid_date: paidDate, promise_date: promiseDate ?? null };

  if (existing) {
    const { error } = await supabase.from('payments').update(payload).eq('id', existing.id);
    throwIfError(error);
  } else {
    const { error } = await supabase
      .from('payments')
      .insert({ hostel_id: hostelId, student_id: studentId, month, year, amount, ...payload });
    throwIfError(error);
  }
};

// Creates a student's payment row for a given month, folding in any
// unpaid balance still open from earlier months (marking those rows
// rolled_forward so they're not double-counted). This is how a missed
// or partial payment carries forward instead of just vanishing.
export const rollForwardAndCreatePayment = async (hostelId: string, studentId: string, month: number, year: number, rent: number) => {
  const { data: openRows, error: openErr } = await supabase
    .from('payments')
    .select('*')
    .eq('hostel_id', hostelId)
    .eq('student_id', studentId)
    .eq('paid', false)
    .eq('rolled_forward', false);
  throwIfError(openErr);

  const carry = (openRows ?? []).reduce((sum, row: any) => sum + (row.amount - (row.paid_amount ?? 0)), 0);

  if (openRows && openRows.length > 0) {
    const ids = openRows.map((r: any) => r.id);
    const { error } = await supabase.from('payments').update({ rolled_forward: true }).in('id', ids);
    throwIfError(error);
  }

  const amount = rent + carry;
  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  if (!existing) {
    const { error } = await supabase
      .from('payments')
      .insert({ hostel_id: hostelId, student_id: studentId, month, year, amount, paid: false, paid_amount: 0, carried_amount: carry });
    throwIfError(error);
  }
};

export const getAllPayments = async (hostelId: string): Promise<Payment[]> => {
  const { data, error } = await supabase
    .from('payments')
    .select('*, students(name, phone)')
    .eq('hostel_id', hostelId)
    .order('year', { ascending: false })
    .order('month', { ascending: false });
  throwIfError(error);
  return (data ?? []).map((p: any) => ({ ...mapPayment(p), studentName: p.students?.name, studentPhone: p.students?.phone }));
};

export const getPaymentsForMonth = async (hostelId: string, month: number, year: number): Promise<Payment[]> => {
  const { data, error } = await supabase
    .from('payments')
    .select('*, students(name, phone)')
    .eq('hostel_id', hostelId)
    .eq('month', month)
    .eq('year', year);
  throwIfError(error);
  return (data ?? []).map((p: any) => ({ ...mapPayment(p), studentName: p.students?.name, studentPhone: p.students?.phone }));
};

const mapPayment = (p: any): Payment => ({
  id: p.id,
  hostelId: p.hostel_id,
  studentId: p.student_id,
  month: p.month,
  year: p.year,
  amount: p.amount,
  paid: p.paid,
  paidAmount: p.paid_amount ?? (p.paid ? p.amount : 0),
  carriedAmount: p.carried_amount ?? 0,
  rolledForward: !!p.rolled_forward,
  promiseDate: p.promise_date ?? null,
  paidDate: p.paid_date,
  createdAt: p.created_at,
});

// ---------- Expenses ----------
export const getAllExpenses = async (hostelId: string): Promise<Expense[]> => {
  const { data, error } = await supabase.from('expenses').select('*').eq('hostel_id', hostelId).order('date', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapExpense);
};

export const createExpense = async (hostelId: string, e: Omit<Expense, 'id' | 'hostelId' | 'createdAt'>) => {
  const { data, error } = await supabase
    .from('expenses')
    .insert({ hostel_id: hostelId, category: e.category, amount: e.amount, description: e.description, date: e.date, paid: e.paid })
    .select()
    .single();
  throwIfError(error);
  return mapExpense(data);
};

export const deleteExpense = async (expenseId: string) => {
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  throwIfError(error);
};

const mapExpense = (e: any): Expense => ({
  id: e.id,
  hostelId: e.hostel_id,
  category: e.category,
  amount: e.amount,
  description: e.description ?? undefined,
  date: e.date,
  paid: e.paid,
  createdAt: e.created_at,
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

// Soft delete only — matches the app exactly. This preserves every past
// salary_payments row (and its linked expense) instead of cascading a hard
// delete through the staff member's payment history.
export const deleteStaffMember = async (staffId: string) => {
  const { error } = await supabase.from('staff').update({ active: false }).eq('id', staffId);
  throwIfError(error);
};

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

// Paying a staff salary creates a linked expense record — and, matching
// the app, automatically deducts any pending advances ("peshgi") first,
// so the expense reflects what actually left the till.
export const paySalary = async (hostelId: string, staffId: string, staffName: string, month: number, year: number, amount: number) => {
  const paidDate = new Date().toISOString().slice(0, 10);
  const pendingAdvances = await getAdvancesByStaff(hostelId, staffId, false);
  const advanceTotal = pendingAdvances.reduce((sum, a) => sum + a.amount, 0);
  const netAmount = Math.max(0, amount - advanceTotal);

  const description = advanceTotal > 0 ? `Salary — ${staffName} (Rs ${advanceTotal} advance deducted)` : `Salary — ${staffName}`;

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

// Undoes a salary payment: removes the linked expense (so it also
// disappears from Finance/Dashboard totals), un-settles any advances
// that were deducted at the same time, and clears the payment row.
export const unmarkSalaryPaid = async (salaryPaymentId: string, expenseId: string | null, hostelId?: string, staffId?: string, paidDate?: string | null) => {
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

  const { error } = await supabase
    .from('salary_payments')
    .update({ paid: false, paid_date: null, expense_id: null })
    .eq('id', salaryPaymentId);
  throwIfError(error);
};

// ---------- Staff advances ("peshgi") ----------
export const giveAdvance = async (hostelId: string, staffId: string, staffName: string, amount: number, notes?: string) => {
  const dateGiven = new Date().toISOString().slice(0, 10);
  const expense = await createExpense(hostelId, {
    category: 'Staff Advance',
    amount,
    description: `Advance — ${staffName}`,
    date: dateGiven,
    paid: true,
  });
  const { error } = await supabase
    .from('staff_advances')
    .insert({ hostel_id: hostelId, staff_id: staffId, amount, date_given: dateGiven, notes: notes ?? null, settled: false, expense_id: expense.id });
  throwIfError(error);
};

export const getAdvancesByStaff = async (hostelId: string, staffId: string, settled?: boolean): Promise<StaffAdvance[]> => {
  let query = supabase.from('staff_advances').select('*').eq('hostel_id', hostelId).eq('staff_id', staffId);
  if (settled !== undefined) query = query.eq('settled', settled);
  const { data, error } = await query.order('date_given', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapAdvance);
};

export const getPendingAdvanceTotal = async (hostelId: string, staffId: string): Promise<number> => {
  const pending = await getAdvancesByStaff(hostelId, staffId, false);
  return pending.reduce((sum, a) => sum + a.amount, 0);
};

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

// ---------- Guests ----------
export const getAllGuests = async (hostelId: string): Promise<Guest[]> => {
  const { data, error } = await supabase
    .from('guests')
    .select('*, rooms(name)')
    .eq('hostel_id', hostelId)
    .order('created_at', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapGuest);
};

export const createGuest = async (hostelId: string, g: Omit<Guest, 'id' | 'hostelId' | 'createdAt' | 'roomName'>) => {
  const { error } = await supabase.from('guests').insert({
    hostel_id: hostelId,
    name: g.name,
    phone: g.phone,
    cnic: g.cnic,
    room_id: g.roomId,
    bed: g.bed,
    daily_rate: g.dailyRate,
    days: g.days,
    total_amount: g.totalAmount,
    check_in_date: g.checkInDate,
    check_out_date: g.checkOutDate,
    active: g.active,
    notes: g.notes,
  });
  throwIfError(error);
};

export const checkOutGuest = async (guestId: string) => {
  const { error } = await supabase.from('guests').update({ active: false }).eq('id', guestId);
  throwIfError(error);
};

export const deleteGuest = async (guestId: string) => {
  const { error } = await supabase.from('guests').delete().eq('id', guestId);
  throwIfError(error);
};

const mapGuest = (g: any): Guest => ({
  id: g.id,
  hostelId: g.hostel_id,
  name: g.name,
  phone: g.phone ?? undefined,
  cnic: g.cnic ?? undefined,
  roomId: g.room_id,
  roomName: g.rooms?.name,
  bed: g.bed,
  dailyRate: g.daily_rate,
  days: g.days,
  totalAmount: g.total_amount,
  checkInDate: g.check_in_date,
  checkOutDate: g.check_out_date,
  active: g.active,
  notes: g.notes ?? undefined,
  createdAt: g.created_at,
});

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

// ---------- Reports (aggregations, computed from existing tables) ----------
export const getRevenueTrend = async (
  hostelId: string,
  months = 6
): Promise<{ month: number; year: number; label: string; collected: number; expenses: number }[]> => {
  const [payments, expenses, guests] = await Promise.all([getAllPayments(hostelId), getAllExpenses(hostelId), getAllGuests(hostelId)]);
  const today = new Date();
  const buckets: { month: number; year: number; label: string; collected: number; expenses: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    // Partial payments count toward what's actually collected, same as the mobile app.
    const rentCollected = payments
      .filter((p) => p.month === month && p.year === year)
      .reduce((s, p) => s + (p.paidAmount ?? (p.paid ? p.amount : 0)), 0);
    // Guests pay in full at check-in, so their revenue counts the month they checked in.
    const guestRevenue = guests
      .filter((g) => {
        const gd = new Date(g.checkInDate);
        return gd.getMonth() + 1 === month && gd.getFullYear() === year;
      })
      .reduce((s, g) => s + g.totalAmount, 0);
    const monthExpenses = expenses
      .filter((e) => {
        const ed = new Date(e.date);
        return ed.getMonth() + 1 === month && ed.getFullYear() === year;
      })
      .reduce((s, e) => s + e.amount, 0);
    buckets.push({ month, year, label: d.toLocaleDateString('en-GB', { month: 'short' }), collected: rentCollected + guestRevenue, expenses: monthExpenses });
  }
  return buckets;
};

export const getExpenseBreakdown = async (hostelId: string): Promise<{ category: string; amount: number }[]> => {
  const expenses = await getAllExpenses(hostelId);
  const map = new Map<string, number>();
  expenses.forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
  return Array.from(map.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
};