import { Guest, Payment, Student } from '../types';
import { wasStudentPresentInPeriod, isDueYet } from './rentCycle';

export type TimeFilter = 'all' | 'month' | 'last' | 'custom';
export interface Period { month: number; year: number; }

export const getCurrentPeriod = (): Period => {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
};

export const getLastPeriod = (): Period => {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
};

// Resolves a filter + optional custom month into an actual period, or
// null for "all time" — same shape used by both Dashboard and Finance.
export const resolvePeriod = (filter: TimeFilter, custom: Period | null): Period | null => {
  if (filter === 'month') return getCurrentPeriod();
  if (filter === 'last') return getLastPeriod();
  if (filter === 'custom' && custom) return custom;
  return null;
};

export const periodLabel = (period: Period | null, monthNames: string[], allTimeLabel = 'All time'): string =>
  period ? `${monthNames[period.month - 1]} ${period.year}` : allTimeLabel;

const findPayment = (payments: Payment[], studentId: string, month: number, year: number): Payment | undefined =>
  payments.find((p) => p.studentId === studentId && p.month === month && p.year === year);

export interface IncomeBreakdown {
  rentIncome: number;
  guestIncome: number;
  pendingAmount: number;
}

// Mirrors the mobile app's Dashboard calculation exactly:
// - All time: true lifetime sum of every paid rent payment + all guest revenue ever,
//   with "pending" always meaning "right now" (only currently-active students, current month).
// - A specific month: only students who actually existed that month count; rent income
//   is what was actually paid that month, pending is only tracked for still-active students.
export const computeIncomeAndPending = (
  students: Student[],
  payments: Payment[],
  guests: Guest[],
  period: Period | null
): IncomeBreakdown => {
  const curPeriod = getCurrentPeriod();
  const activeStudents = students.filter((s) => s.active);

  if (!period) {
    // Partial payments count toward income too (paidAmount), not just fully-paid rows.
    const rentIncome = payments.reduce((s, p) => s + (p.paidAmount ?? (p.paid ? p.amount : 0)), 0);
    const guestIncome = guests.reduce((s, g) => s + g.totalAmount, 0);
    let pendingAmount = 0;
    activeStudents.forEach((st) => {
      if (!wasStudentPresentInPeriod(st, curPeriod.month, curPeriod.year)) return;
      const pay = findPayment(payments, st.id, curPeriod.month, curPeriod.year);
      // Pending is what's LEFT after any partial collection, not the full amount —
      // and only counts once this student's personal due day has actually arrived.
      if ((!pay || !pay.paid) && isDueYet(st.joinDate, curPeriod.month, curPeriod.year)) {
        pendingAmount += (pay?.amount ?? st.rent) - (pay?.paidAmount ?? 0);
      }
    });
    return { rentIncome, guestIncome, pendingAmount };
  }

  let rentIncome = 0;
  let pendingAmount = 0;
  students.forEach((st) => {
    if (!wasStudentPresentInPeriod(st, period.month, period.year)) return;
    const pay = findPayment(payments, st.id, period.month, period.year);
    // Count whatever's actually been collected (partial or full), same as the mobile app.
    rentIncome += pay?.paidAmount ?? (pay?.paid ? pay.amount : 0);
    // Only counts as pending once this student's personal due day for this month has arrived.
    if (!pay?.paid && st.active && isDueYet(st.joinDate, period.month, period.year)) {
      pendingAmount += (pay?.amount ?? st.rent) - (pay?.paidAmount ?? 0);
    }
  });
  const guestIncome = guests
    .filter((g) => {
      const d = new Date(g.checkInDate);
      return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
    })
    .reduce((s, g) => s + g.totalAmount, 0);

  return { rentIncome, guestIncome, pendingAmount };
};

// Finance page's "invoiced vs collected vs outstanding" view, per student —
// same shape as the app, but "All Time" here is a true lifetime total
// (a deliberate improvement over the app, where All Time only reflected
// each student's current-month status rather than their full history).
export interface FinanceTotals {
  studentsInPeriod: Student[];
  guestsInPeriod: Guest[];
  rentTotal: number;
  rentCollected: number;
  rentOutstanding: number;
  guestTotal: number;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  paymentOf: (studentId: string) => Payment | undefined;
}

export const computeFinanceTotals = (
  students: Student[],
  payments: Payment[],
  guests: Guest[],
  period: Period | null
): FinanceTotals => {
  if (!period) {
    // True lifetime total: every payment record ever, for every student.
    const studentsInPeriod = students;
    const guestsInPeriod = guests;
    const rentTotal = payments.reduce((s, p) => s + p.amount, 0);
    // Partial payments count toward what's actually collected, same as the mobile app.
    const rentCollected = payments.reduce((s, p) => s + (p.paidAmount ?? (p.paid ? p.amount : 0)), 0);
    const guestTotal = guestsInPeriod.reduce((s, g) => s + g.totalAmount, 0);
    return {
      studentsInPeriod,
      guestsInPeriod,
      rentTotal,
      rentCollected,
      rentOutstanding: rentTotal - rentCollected,
      guestTotal,
      totalInvoiced: rentTotal + guestTotal,
      totalCollected: rentCollected + guestTotal,
      totalOutstanding: rentTotal - rentCollected,
      // Lifetime view has no single "the payment" per student, so this isn't used for paid-badges in that mode.
      paymentOf: () => undefined,
    };
  }

  const studentsInPeriod = students.filter((st) => wasStudentPresentInPeriod(st, period.month, period.year));
  const guestsInPeriod = guests.filter((g) => {
    const d = new Date(g.checkInDate);
    return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
  });
  const paymentOf = (studentId: string) => findPayment(payments, studentId, period.month, period.year);
  const amountFor = (st: Student) => paymentOf(st.id)?.amount ?? st.rent;

  const rentTotal = studentsInPeriod.reduce((s, st) => s + amountFor(st), 0);
  // Count whatever's actually been collected (partial or full), not just fully-paid rows.
  const rentCollected = studentsInPeriod.reduce((s, st) => {
    const pay = paymentOf(st.id);
    return s + (pay?.paidAmount ?? (pay?.paid ? pay.amount : 0));
  }, 0);
  const guestTotal = guestsInPeriod.reduce((s, g) => s + g.totalAmount, 0);

  return {
    studentsInPeriod,
    guestsInPeriod,
    rentTotal,
    rentCollected,
    rentOutstanding: rentTotal - rentCollected,
    guestTotal,
    totalInvoiced: rentTotal + guestTotal,
    totalCollected: rentCollected + guestTotal,
    totalOutstanding: rentTotal - rentCollected,
    paymentOf,
  };
};