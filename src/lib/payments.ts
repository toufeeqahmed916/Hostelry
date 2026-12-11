import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError, todayISO, UserError } from './errors';
import { getAllStudents } from './tenants';
import { applyCollection, applyExtraCharge, newMonthAmount } from '../domain/payments';
import { dueMonthsSinceJoining } from '../domain/rentCycle';
import i18n from '../i18n';
import { compressImage } from '../utils/image';
import type { Payment, PayMode } from '../types';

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
  payMode: p.pay_mode ?? null,
  tid: p.tid ?? null,
  proofPath: p.proof_path ?? null,
  extraCharges: p.extra_charges ?? 0,
  extraNote: p.extra_note ?? null,
  createdAt: p.created_at,
});

const withStudent = (p: any): Payment => ({ ...mapPayment(p), studentName: p.students?.name, studentPhone: p.students?.phone });

export const getPaymentForMonth = async (hostelId: string, studentId: string, month: number, year: number): Promise<Payment | null> => {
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

export const getAllPayments = async (hostelId: string): Promise<Payment[]> => {
  const { data, error } = await supabase
    .from('payments')
    .select('*, students(name, phone)')
    .eq('hostel_id', hostelId)
    .order('year', { ascending: false })
    .order('month', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(withStudent);
};

export const getPaymentsForMonth = async (hostelId: string, month: number, year: number): Promise<Payment[]> => {
  const { data, error } = await supabase
    .from('payments')
    .select('*, students(name, phone)')
    .eq('hostel_id', hostelId)
    .eq('month', month)
    .eq('year', year);
  throwIfError(error);
  return (data ?? []).map(withStudent);
};

// Simple "Mark as Paid" toggle.
export const markPaymentPaid = async (paymentId: string, paid: boolean, amount?: number) => {
  let paidAmount = 0;
  if (paid) {
    if (amount !== undefined) paidAmount = amount;
    else {
      const { data } = await supabase.from('payments').select('amount').eq('id', paymentId).maybeSingle();
      paidAmount = data?.amount ?? 0;
    }
  }
  const { error } = await supabase
    .from('payments')
    .update({ paid, paid_date: paid ? todayISO() : null, paid_amount: paidAmount })
    .eq('id', paymentId);
  throwIfError(error);
};

// How the money came in (Phase 4). All optional.
export interface PaymentDetails {
  mode?: PayMode | null;
  tid?: string | null;
  proof?: File | null; // screenshot; needs the organization id for its folder
  organizationId?: string | null;
}

// Records a partial or full collection for a month. `paid` only becomes
// true once the full amount is collected; the shortfall rolls forward.
// `collectedAmount` is the month's TOTAL collected so far.
export const recordPartialPayment = async (
  hostelId: string,
  studentId: string,
  month: number,
  year: number,
  amount: number,
  collectedAmount: number,
  paidDate: string,
  promiseDate?: string | null,
  details: PaymentDetails = {}
): Promise<string | undefined> => {
  const { paid } = applyCollection(amount, collectedAmount);
  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  const base = { paid, paid_amount: collectedAmount, paid_date: paidDate, promise_date: promiseDate ?? null };

  let paymentId = existing?.id;
  if (existing) {
    const { error } = await supabase.from('payments').update(base).eq('id', existing.id);
    throwIfError(error);
  } else {
    const { data, error } = await supabase
      .from('payments')
      .insert({ hostel_id: hostelId, student_id: studentId, month, year, amount, ...base })
      .select('id')
      .single();
    throwIfError(error);
    paymentId = data?.id;
  }
  if (paymentId) await savePaymentDetails(paymentId, details);
  return paymentId;
};

// Mode, TID and screenshot are saved separately so the payment itself is
// never lost if the screenshot upload fails on a weak signal, or if
// migration 0009 hasn't been run yet.
const savePaymentDetails = async (paymentId: string, d: PaymentDetails) => {
  const extra: Record<string, unknown> = {};
  if (d.mode) extra.pay_mode = d.mode;
  if (d.tid?.trim()) extra.tid = d.tid.trim();
  if (d.proof && d.organizationId) {
    const file = await compressImage(d.proof);
    const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : 'jpg';
    const path = `${d.organizationId}/payments/${paymentId}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw new UserError(i18n.t('payment.proofFailed'));
    extra.proof_path = path;
  }
  if (Object.keys(extra).length === 0) return;
  const { error } = await supabase.from('payments').update(extra).eq('id', paymentId);
  if (error && isMissingInDatabase(error)) return; // migration 0009 not run yet
  throwIfError(error);
};

// Extra charges on one month (owner types the amount and what it is for).
// Unpaid extras carry into next month like unpaid rent.
export const setExtraCharge = async (payment: Payment, extra: number, note: string | null) => {
  const { amount, paid } = applyExtraCharge(payment, extra);
  const { error } = await supabase
    .from('payments')
    .update({ amount, paid, extra_charges: Math.max(0, Math.round(extra)), extra_note: note?.trim() || null })
    .eq('id', payment.id);
  if (error && isMissingInDatabase(error)) throw new UserError(i18n.t('extra.needsUpdate'));
  throwIfError(error);
};

// Short-lived link to view a payment screenshot (private bucket).
export const getProofUrl = async (path: string): Promise<string | null> => {
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 600);
  if (error) return null;
  return data?.signedUrl ?? null;
};

// Creates a month's rent row, folding in any unpaid balance from earlier
// months and marking those rows rolled_forward so they are not double-counted.
export const rollForwardAndCreatePayment = async (hostelId: string, studentId: string, month: number, year: number, rent: number) => {
  const { data: openRows, error: openErr } = await supabase
    .from('payments')
    .select('*')
    .eq('hostel_id', hostelId)
    .eq('student_id', studentId)
    .eq('paid', false)
    .eq('rolled_forward', false);
  throwIfError(openErr);

  const rows = openRows ?? [];
  const { amount, carriedAmount } = newMonthAmount(
    rent,
    rows.map((r: any) => ({ amount: r.amount, paidAmount: r.paid_amount }))
  );

  if (rows.length > 0) {
    const { error } = await supabase.from('payments').update({ rolled_forward: true }).in('id', rows.map((r: any) => r.id));
    throwIfError(error);
  }

  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  if (!existing) {
    const { error } = await supabase
      .from('payments')
      .insert({ hostel_id: hostelId, student_id: studentId, month, year, amount, paid: false, paid_amount: 0, carried_amount: carriedAmount });
    throwIfError(error);
  }
};

// If a tenant's rent changes and this month is not paid yet, update this
// month's amount too (mirrors the Expo app's syncCurrentMonthRentIfUnpaid).
export const syncCurrentMonthRentIfUnpaid = async (hostelId: string, studentId: string, month: number, year: number, newRent: number) => {
  const existing = await getPaymentForMonth(hostelId, studentId, month, year);
  if (existing && !existing.paid) {
    // Keeps any extra charges the owner added to this month.
    const { error } = await supabase.from('payments').update({ amount: newRent + existing.extraCharges }).eq('id', existing.id);
    throwIfError(error);
  }
};

// ---------- Monthly rent row generation ----------
// The database creates rent rows every night at 00:30 PKT (migrations 0003/0004).
// The app only asks for it right after a tenant is added or changed, plus one
// safety check per device per day.

// Ask the database to create any missing rent rows for this hostel now.
// If migration 0003 isn't installed yet, does the same work in the browser.
export const refreshRentRows = async (hostelId: string): Promise<void> => {
  const { error } = await supabase.rpc('generate_my_rent_rows', { p_hostel_id: hostelId });
  if (!error) return;
  if (isMissingInDatabase(error)) return backfillHistoricalPayments(hostelId);
  throwIfError(error);
};

// Page-load safety net: at most once a day per device. Returns true if it ran.
export const refreshRentRowsDaily = async (hostelId: string): Promise<boolean> => {
  const key = `hostelry_rent_checked_${hostelId}`;
  const today = todayISO();
  if (localStorage.getItem(key) === today) return false;
  await refreshRentRows(hostelId);
  localStorage.setItem(key, today);
  return true;
};

// Browser version of the database job (fallback only). Creates every missing
// rent row from each active tenant's joining month up to now. Safe to repeat.
const backfillHistoricalPayments = async (hostelId: string): Promise<void> => {
  const students = (await getAllStudents(hostelId)).filter((s) => s.active);
  await Promise.all(
    students.map(async (student) => {
      for (const { month, year } of dueMonthsSinceJoining(student.joinDate)) {
        const existing = await getPaymentForMonth(hostelId, student.id, month, year);
        if (!existing) await rollForwardAndCreatePayment(hostelId, student.id, month, year, student.rent);
      }
    })
  );
};

