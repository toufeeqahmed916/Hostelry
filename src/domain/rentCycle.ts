import type { Student } from '../types';

// ============================================================
// Rent cycle rules, ported 1:1 from hostelry-app/src/utils/paymentCycle.ts.
// Keep these identical to the Expo app so numbers never differ between
// the phone app and the website.
//
// BILLING MODEL
// - Every payment row belongs to a CALENDAR month (1st to end of month).
// - The tenant's joining day decides WHEN in that month rent is due
//   (joined on the 20th -> due on the 20th every month).
// - In short months the due day is clamped (joined 31st -> due 28/29 Feb).
//
// Every function takes an optional `today` so tests can pin the date.
// ============================================================

export interface MonthKey {
  month: number; // 1-12
  year: number;
}

const startOfDay = (d: Date): Date => {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

// Due day for a given month, clamped to the month's length.
export const getDueDay = (joinDay: number, month: number, year: number): number => {
  const daysInMonth = new Date(year, month, 0).getDate();
  return Math.min(joinDay, daysInMonth);
};

export const getDueDate = (joinDate: string, month: number, year: number): Date => {
  const joinDay = new Date(joinDate).getDate();
  return new Date(year, month - 1, getDueDay(joinDay, month, year));
};

export const getNextDueDate = (joinDate: string, today: Date = new Date()): Date => {
  const joinDay = new Date(joinDate).getDate();
  if (today.getDate() < joinDay) {
    return new Date(today.getFullYear(), today.getMonth(), getDueDay(joinDay, today.getMonth() + 1, today.getFullYear()));
  }
  const next = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const nextMonth = next.getMonth() + 1;
  const nextYear = next.getFullYear();
  return new Date(nextYear, nextMonth - 1, getDueDay(joinDay, nextMonth, nextYear));
};

// Has this tenant's due day for this month arrived yet? A tenant who joined
// on the 20th is "upcoming", not "unpaid", on the 1st.
export const isDueYet = (joinDate: string, month: number, year: number, today: Date = new Date()): boolean =>
  startOfDay(today).getTime() >= startOfDay(getDueDate(joinDate, month, year)).getTime();

// Overdue = unpaid AND the due day has fully passed (due day itself is not overdue).
export const isPaymentOverdue = (
  joinDate: string,
  month: number,
  year: number,
  paid: boolean,
  today: Date = new Date()
): boolean => {
  if (paid) return false;
  return startOfDay(today).getTime() > startOfDay(getDueDate(joinDate, month, year)).getTime();
};

// Whole days since the due date (0 on the due day, negative before it).
export const daysOverdue = (joinDate: string, month: number, year: number, today: Date = new Date()): number => {
  const diff = startOfDay(today).getTime() - startOfDay(getDueDate(joinDate, month, year)).getTime();
  return Math.round(diff / 86_400_000);
};

// Was this tenant present in the given calendar month? A tenant who is
// inactive today still counts in every month up to and including the month
// they left, so marking someone as left never changes past revenue.
export const wasStudentPresentInPeriod = (
  student: Pick<Student, 'joinDate' | 'active' | 'leftMonth' | 'leftYear'>,
  month: number,
  year: number
): boolean => {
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

// Every month, from the joining month up to the current month, whose due
// date has already arrived. These are the months that need a rent row.
// Capped at 600 months (50 years), same safety limit as the Expo app.
export const dueMonthsSinceJoining = (joinDate: string, today: Date = new Date()): MonthKey[] => {
  const join = new Date(joinDate);
  const todayStart = startOfDay(today);
  const currentMonthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);
  let cursor = new Date(join.getFullYear(), join.getMonth(), 1);
  const months: MonthKey[] = [];

  for (let i = 0; i < 600 && cursor.getTime() <= currentMonthStart.getTime(); i++) {
    const month = cursor.getMonth() + 1;
    const year = cursor.getFullYear();
    if (getDueDate(joinDate, month, year).getTime() <= todayStart.getTime()) months.push({ month, year });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return months;
};
