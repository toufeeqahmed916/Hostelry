import { Student } from '../types';
import { getPaymentForMonth, rollForwardAndCreatePayment, getAllStudents } from '../lib/db';

// ============================================================
// Ported 1:1 from the Hostel 24 mobile app's paymentCycle.ts.
// This is the source of truth for how rent billing works —
// keep this logic identical to the app so numbers never diverge
// between the app and the web dashboard.
// ============================================================

// Was this student actually present during the given calendar
// month/year? Used instead of a plain `active` check — a student
// who is inactive TODAY still counts fully in every month up to
// and including the month they left, so marking someone inactive
// never changes past revenue. Only months AFTER their leave month
// exclude them.
export const wasStudentPresentInPeriod = (student: Student, month: number, year: number): boolean => {
  const join = new Date(student.joinDate);
  const periodStart = new Date(year, month - 1, 1);
  const joinMonthStart = new Date(join.getFullYear(), join.getMonth(), 1);

  if (joinMonthStart.getTime() > periodStart.getTime()) return false;
  if (student.active) return true;

  if (student.leftMonth != null && student.leftYear != null) {
    const leftMonthStart = new Date(student.leftYear, student.leftMonth - 1, 1);
    return periodStart.getTime() <= leftMonthStart.getTime();
  }

  return true;
};

// ============================================================
// BILLING MODEL
// ------------------------------------------------------------
// Every payment record belongs to a CALENDAR month (1st–end of
// month) — this is what Finance, Dashboard and Students all agree
// on, so "This Month" always means the same thing everywhere.
//
// A student's personal join-day still controls WHEN inside that
// calendar month their rent is due (e.g. joined on the 20th → due
// on the 20th every month), but the payment record itself is
// always filed under the real calendar month/year.
// ============================================================

const getDueDay = (joinDay: number, month: number, year: number): number => {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Math.min(joinDay, daysInMonth);
};

export const getNextDueDate = (joinDate: string): Date => {
  const join = new Date(joinDate);
  const joinDay = join.getDate();
  const today = new Date();
  const todayDay = today.getDate();

  if (todayDay < joinDay) {
    return new Date(today.getFullYear(), today.getMonth(), getDueDay(joinDay, today.getMonth() + 1, today.getFullYear()));
  } else {
    const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const nextMonth = nextMonthDate.getMonth() + 1;
    const nextYear = nextMonthDate.getFullYear();
    return new Date(nextYear, nextMonth - 1, getDueDay(joinDay, nextMonth, nextYear));
  }
};

// Has this student's personal due day for this month/year arrived yet?
// Used to distinguish "not due yet" (upcoming) from "due and unpaid" —
// a student who joined on the 20th shouldn't be flagged as unpaid on the 1st.
export const isDueYet = (joinDate: string, month: number, year: number): boolean => {
  const join = new Date(joinDate);
  const dueDay = getDueDay(join.getDate(), month, year);
  const dueDate = new Date(year, month - 1, dueDay);
  dueDate.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime() >= dueDate.getTime();
};

export const isPaymentOverdue = (joinDate: string, month: number, year: number, paid: boolean): boolean => {
  if (paid) return false;
  const join = new Date(joinDate);
  const dueDay = getDueDay(join.getDate(), month, year);
  const dueDate = new Date(year, month - 1, dueDay);
  dueDate.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime() > dueDate.getTime();
};

// Backfills every historical due payment record for every active
// student, from their join month up to the current month. Safe to
// call repeatedly — rollForwardAndCreatePayment never overwrites an existing row.
export const backfillHistoricalPayments = async (hostelId: string): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const students = await getAllStudents(hostelId);
  const activeStudents = students.filter((s) => s.active);

  await Promise.all(
    activeStudents.map(async (student) => {
      const join = new Date(student.joinDate);
      const joinDay = join.getDate();

      let cursor = new Date(join.getFullYear(), join.getMonth(), 1);
      const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      let iterations = 0;

      while (cursor.getTime() <= currentMonthStart.getTime() && iterations < 600) {
        iterations++;
        const month = cursor.getMonth() + 1;
        const year = cursor.getFullYear();
        const dueDay = getDueDay(joinDay, month, year);
        const dueDate = new Date(year, month - 1, dueDay);
        dueDate.setHours(0, 0, 0, 0);

        if (dueDate.getTime() <= today.getTime()) {
          const existing = await getPaymentForMonth(hostelId, student.id, month, year);
          if (!existing) {
            await rollForwardAndCreatePayment(hostelId, student.id, month, year, student.rent);
          }
        }

        cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      }
    })
  );
};

export const ensureCurrentMonthPayments = async (hostelId: string): Promise<void> => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const month = today.getMonth() + 1;
  const year = today.getFullYear();

  const students = await getAllStudents(hostelId);
  const activeStudents = students.filter((s) => s.active);

  await Promise.all(
    activeStudents.map(async (student) => {
      const join = new Date(student.joinDate);
      const dueDay = getDueDay(join.getDate(), month, year);
      const dueDate = new Date(year, month - 1, dueDay);
      dueDate.setHours(0, 0, 0, 0);

      if (dueDate.getTime() <= today.getTime()) {
        const existing = await getPaymentForMonth(hostelId, student.id, month, year);
        if (!existing) {
          await rollForwardAndCreatePayment(hostelId, student.id, month, year, student.rent);
        }
      }
    })
  );
};