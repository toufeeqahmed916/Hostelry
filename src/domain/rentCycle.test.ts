import { describe, expect, it } from 'vitest';
import {
  daysOverdue,
  dueMonthsSinceJoining,
  getDueDay,
  getNextDueDate,
  isDueYet,
  isPaymentOverdue,
  wasStudentPresentInPeriod,
} from './rentCycle';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const ymd = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

describe('getDueDay', () => {
  it('uses the joining day', () => {
    expect(getDueDay(20, 3, 2026)).toBe(20);
  });
  it('clamps to the last day of short months', () => {
    expect(getDueDay(31, 2, 2026)).toBe(28);
    expect(getDueDay(31, 2, 2028)).toBe(29); // leap year
    expect(getDueDay(31, 4, 2026)).toBe(30);
  });
});

describe('getNextDueDate', () => {
  it('is later this month when the due day has not come yet', () => {
    expect(ymd(getNextDueDate('2026-01-20', d(2026, 3, 5)))).toEqual([2026, 3, 20]);
  });
  it('is next month on or after the due day', () => {
    expect(ymd(getNextDueDate('2026-01-20', d(2026, 3, 20)))).toEqual([2026, 4, 20]);
    expect(ymd(getNextDueDate('2026-01-20', d(2026, 3, 25)))).toEqual([2026, 4, 20]);
  });
  it('rolls over the year in December', () => {
    expect(ymd(getNextDueDate('2026-01-10', d(2026, 12, 15)))).toEqual([2027, 1, 10]);
  });
  it('clamps a 31st joiner to the end of February', () => {
    expect(ymd(getNextDueDate('2026-01-31', d(2026, 2, 1)))).toEqual([2026, 2, 28]);
  });
});

describe('isDueYet / isPaymentOverdue / daysOverdue', () => {
  const join = '2026-01-20';
  it('is not due before the due day', () => {
    expect(isDueYet(join, 3, 2026, d(2026, 3, 19))).toBe(false);
    expect(isPaymentOverdue(join, 3, 2026, false, d(2026, 3, 19))).toBe(false);
  });
  it('is due but not overdue on the due day', () => {
    expect(isDueYet(join, 3, 2026, d(2026, 3, 20))).toBe(true);
    expect(isPaymentOverdue(join, 3, 2026, false, d(2026, 3, 20))).toBe(false);
    expect(daysOverdue(join, 3, 2026, d(2026, 3, 20))).toBe(0);
  });
  it('is overdue the day after', () => {
    expect(isPaymentOverdue(join, 3, 2026, false, d(2026, 3, 21))).toBe(true);
    expect(daysOverdue(join, 3, 2026, d(2026, 3, 26))).toBe(6);
  });
  it('is never overdue once paid', () => {
    expect(isPaymentOverdue(join, 3, 2026, true, d(2026, 4, 30))).toBe(false);
  });
});

describe('wasStudentPresentInPeriod', () => {
  const base = { joinDate: '2026-03-15', active: true, leftMonth: null, leftYear: null };
  it('excludes months before joining', () => {
    expect(wasStudentPresentInPeriod(base, 2, 2026)).toBe(false);
  });
  it('includes the joining month and later for active tenants', () => {
    expect(wasStudentPresentInPeriod(base, 3, 2026)).toBe(true);
    expect(wasStudentPresentInPeriod(base, 12, 2027)).toBe(true);
  });
  it('includes months up to and including the month they left', () => {
    const left = { ...base, active: false, leftMonth: 6, leftYear: 2026 };
    expect(wasStudentPresentInPeriod(left, 6, 2026)).toBe(true);
    expect(wasStudentPresentInPeriod(left, 7, 2026)).toBe(false);
  });
});

describe('dueMonthsSinceJoining (backfill)', () => {
  it('lists every month whose due day has arrived', () => {
    expect(dueMonthsSinceJoining('2026-01-20', d(2026, 3, 25))).toEqual([
      { month: 1, year: 2026 },
      { month: 2, year: 2026 },
      { month: 3, year: 2026 },
    ]);
  });
  it('skips the current month until its due day', () => {
    expect(dueMonthsSinceJoining('2026-01-20', d(2026, 3, 19))).toEqual([
      { month: 1, year: 2026 },
      { month: 2, year: 2026 },
    ]);
  });
  it('crosses year boundaries', () => {
    const months = dueMonthsSinceJoining('2025-11-05', d(2026, 1, 5));
    expect(months).toEqual([
      { month: 11, year: 2025 },
      { month: 12, year: 2025 },
      { month: 1, year: 2026 },
    ]);
  });
  it('returns nothing for a future joining date', () => {
    expect(dueMonthsSinceJoining('2026-05-01', d(2026, 3, 1))).toEqual([]);
  });
});
