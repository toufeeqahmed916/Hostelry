import type { Payment, Student } from '../types';
import { daysOverdue, getDueDate, getNextDueDate } from './rentCycle';

// ============================================================
// "Who owes today": sorts every active tenant into
//   overdue  – unpaid and the due day has passed
//   today    – unpaid and the due day is today
//   upcoming – the next due day is within the next 7 days
// Due day = the tenant's joining day (see rentCycle.ts).
// Pure: pass `today` in tests.
// ============================================================

export type DueBucket = 'overdue' | 'today' | 'upcoming';

export interface DueItem {
  student: Student;
  bucket: DueBucket;
  // The open rent row to collect against. null = the row hasn't been
  // created yet (the nightly job fills it in); collecting creates it.
  payment: Payment | null;
  month: number;
  year: number;
  amountDue: number; // full amount of the row (rent + carried balance)
  outstanding: number; // what is still owed
  dueDate: Date;
  days: number; // days late (overdue), 0 (today), days until due (upcoming)
}

export const UPCOMING_DAYS = 7;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayDiff = (a: Date, b: Date) => Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86_400_000);

const isOpen = (p: Payment) => !p.paid && !p.rolledForward;
const newestFirst = (a: Payment, b: Payment) => b.year - a.year || b.month - a.month;

export function classifyStudent(student: Student, payments: Payment[], today: Date = new Date()): DueItem | null {
  if (!student.active) return null;
  if (startOfDay(new Date(student.joinDate)) > startOfDay(today)) return null;

  const mine = payments.filter((p) => p.studentId === student.id);

  // 1. An open (unpaid, not rolled forward) row whose due day has arrived.
  const open = mine.filter(isOpen).sort(newestFirst)[0];
  if (open) {
    const dueDate = getDueDate(student.joinDate, open.month, open.year);
    const days = daysOverdue(student.joinDate, open.month, open.year, today);
    if (days >= 0) {
      return {
        student,
        bucket: days > 0 ? 'overdue' : 'today',
        payment: open,
        month: open.month,
        year: open.year,
        amountDue: open.amount,
        outstanding: Math.max(0, open.amount - open.paidAmount),
        dueDate,
        days,
      };
    }
  }

  // 2. This month is due but its row doesn't exist yet (nightly job not run).
  const month = today.getMonth() + 1;
  const year = today.getFullYear();
  const thisMonthDue = getDueDate(student.joinDate, month, year);
  const thisMonthRow = mine.find((p) => p.month === month && p.year === year);
  if (!thisMonthRow && !open && dayDiff(today, thisMonthDue) >= 0) {
    const days = dayDiff(today, thisMonthDue);
    return {
      student,
      bucket: days > 0 ? 'overdue' : 'today',
      payment: null,
      month,
      year,
      amountDue: student.rent,
      outstanding: student.rent,
      dueDate: thisMonthDue,
      days,
    };
  }

  // 3. Coming up in the next 7 days (skipped if already paid in advance).
  const next = getNextDueDate(student.joinDate, today);
  const until = dayDiff(next, today);
  if (until >= 1 && until <= UPCOMING_DAYS) {
    const nm = next.getMonth() + 1;
    const ny = next.getFullYear();
    const row = mine.find((p) => p.month === nm && p.year === ny);
    if (row?.paid) return null;
    const amountDue = row?.amount ?? student.rent;
    const earlierOpen = open && open !== row ? Math.max(0, open.amount - open.paidAmount) : 0;
    const outstanding = Math.max(0, amountDue - (row?.paidAmount ?? 0)) + earlierOpen;
    return { student, bucket: 'upcoming', payment: row ?? null, month: nm, year: ny, amountDue, outstanding, dueDate: next, days: until };
  }

  return null;
}

export interface DuesSummary {
  overdue: DueItem[];
  today: DueItem[];
  upcoming: DueItem[];
  overdueTotal: number;
  todayTotal: number;
  upcomingTotal: number;
}

export function buildDues(students: Student[], payments: Payment[], today: Date = new Date()): DuesSummary {
  const items = students.map((s) => classifyStudent(s, payments, today)).filter((i): i is DueItem => !!i && i.outstanding > 0);
  const byName = (a: DueItem, b: DueItem) => a.student.name.localeCompare(b.student.name);
  const overdue = items.filter((i) => i.bucket === 'overdue').sort((a, b) => b.days - a.days || byName(a, b));
  const todayList = items.filter((i) => i.bucket === 'today').sort(byName);
  const upcoming = items.filter((i) => i.bucket === 'upcoming').sort((a, b) => a.days - b.days || byName(a, b));
  const sum = (list: DueItem[]) => list.reduce((s, i) => s + i.outstanding, 0);
  return {
    overdue,
    today: todayList,
    upcoming,
    overdueTotal: sum(overdue),
    todayTotal: sum(todayList),
    upcomingTotal: sum(upcoming),
  };
}

// Colour of a tenant's bed on the bed map.
//   paid    – nothing due right now (green)
//   due     – due today, or part paid (amber)
//   overdue – due day passed and nothing paid yet (red)
export type RentStatus = 'paid' | 'due' | 'overdue';

export function rentStatus(student: Student, payments: Payment[], today: Date = new Date()): RentStatus {
  const item = classifyStudent(student, payments, today);
  if (!item || item.bucket === 'upcoming' || item.outstanding <= 0) return 'paid';
  if ((item.payment?.paidAmount ?? 0) > 0) return 'due';
  return item.bucket === 'overdue' ? 'overdue' : 'due';
}
