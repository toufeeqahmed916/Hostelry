import { describe, expect, it } from 'vitest';
import { buildDues, classifyStudent, rentStatus } from './collection';
import type { Payment, Student } from '../types';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

const student = (id: string, joinDate: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: 'h', name: id, roomId: 'r', bed: '1', rent: 10000, joinDate, active: true, payMethod: 'Cash', createdAt: joinDate, ...extra,
});

const pay = (studentId: string, month: number, year: number, extra: Partial<Payment> = {}): Payment => ({
  id: `${studentId}-${year}-${month}`, hostelId: 'h', studentId, month, year, amount: 10000, paid: false, paidAmount: 0,
  carriedAmount: 0, extraCharges: 0, rolledForward: false, promiseDate: null, paidDate: null, createdAt: '', ...extra,
});

describe('classifyStudent', () => {
  const today = d(2026, 3, 10);

  it('due today when the joining day is today and rent is unpaid', () => {
    const item = classifyStudent(student('ali', '2025-06-10'), [pay('ali', 3, 2026)], today);
    expect(item?.bucket).toBe('today');
    expect(item?.days).toBe(0);
    expect(item?.outstanding).toBe(10000);
  });

  it('overdue with the number of days late', () => {
    const item = classifyStudent(student('ali', '2025-06-03'), [pay('ali', 3, 2026)], today);
    expect(item?.bucket).toBe('overdue');
    expect(item?.days).toBe(7);
  });

  it('counts only what is left after a partial payment', () => {
    const item = classifyStudent(student('ali', '2025-06-03'), [pay('ali', 3, 2026, { paidAmount: 4000 })], today);
    expect(item?.outstanding).toBe(6000);
  });

  it('uses the newest open row, not ones already rolled forward', () => {
    const rows = [
      pay('ali', 2, 2026, { rolledForward: true }),
      pay('ali', 3, 2026, { amount: 20000, carriedAmount: 10000 }),
    ];
    const item = classifyStudent(student('ali', '2025-06-03'), rows, today);
    expect(item?.month).toBe(3);
    expect(item?.outstanding).toBe(20000);
  });

  it('nothing when this month is paid and the next due day is far away', () => {
    expect(classifyStudent(student('ali', '2025-06-03'), [pay('ali', 3, 2026, { paid: true, paidAmount: 10000 })], today)).toBeNull();
  });

  it('upcoming when due within 7 days', () => {
    const item = classifyStudent(student('ali', '2025-06-15'), [pay('ali', 2, 2026, { paid: true, paidAmount: 10000 })], today);
    expect(item?.bucket).toBe('upcoming');
    expect(item?.days).toBe(5);
    expect(item?.payment).toBeNull();
  });

  it('upcoming next month near the end of the month', () => {
    const item = classifyStudent(student('ali', '2025-06-02'), [pay('ali', 3, 2026, { paid: true, paidAmount: 10000 })], d(2026, 3, 28));
    expect(item?.bucket).toBe('upcoming');
    expect([item?.month, item?.year]).toEqual([4, 2026]);
    expect(item?.days).toBe(5);
  });

  it('skips upcoming rent that was already paid in advance', () => {
    const rows = [pay('ali', 3, 2026, { paid: true, paidAmount: 10000 })];
    expect(classifyStudent(student('ali', '2025-06-15'), rows, today)).toBeNull();
  });

  it('due even when the nightly job has not made the row yet', () => {
    const item = classifyStudent(student('ali', '2025-06-08'), [pay('ali', 2, 2026, { paid: true, paidAmount: 10000 })], today);
    expect(item?.bucket).toBe('overdue');
    expect(item?.payment).toBeNull();
    expect([item?.month, item?.year]).toEqual([3, 2026]);
    expect(item?.days).toBe(2);
  });

  it('ignores tenants who left or have not joined yet', () => {
    expect(classifyStudent(student('ali', '2025-06-03', { active: false }), [pay('ali', 3, 2026)], today)).toBeNull();
    expect(classifyStudent(student('ali', '2026-03-20'), [], today)).toBeNull();
  });
});

describe('buildDues', () => {
  it('splits into lists, sorts most-late first and totals each list', () => {
    const today = d(2026, 3, 10);
    const students = [student('a', '2025-01-01'), student('b', '2025-01-05'), student('c', '2025-01-10'), student('e', '2025-01-12')];
    const payments = [pay('a', 3, 2026), pay('b', 3, 2026, { paidAmount: 2500 }), pay('c', 3, 2026), pay('e', 2, 2026, { paid: true, paidAmount: 10000 })];
    const dues = buildDues(students, payments, today);
    expect(dues.overdue.map((i) => i.student.id)).toEqual(['a', 'b']);
    expect(dues.today.map((i) => i.student.id)).toEqual(['c']);
    expect(dues.upcoming.map((i) => i.student.id)).toEqual(['e']);
    expect(dues.overdueTotal).toBe(17500);
    expect(dues.todayTotal).toBe(10000);
  });
});

describe('rentStatus (bed map colour)', () => {
  const today = d(2026, 3, 10);
  it('paid when this month is paid', () => {
    expect(rentStatus(student('ali', '2025-06-03'), [pay('ali', 3, 2026, { paid: true, paidAmount: 10000 })], today)).toBe('paid');
  });
  it('overdue when late and nothing paid', () => {
    expect(rentStatus(student('ali', '2025-06-03'), [pay('ali', 3, 2026)], today)).toBe('overdue');
  });
  it('due when part paid', () => {
    expect(rentStatus(student('ali', '2025-06-03'), [pay('ali', 3, 2026, { paidAmount: 4000 })], today)).toBe('due');
  });
  it('due on the due day itself', () => {
    expect(rentStatus(student('ali', '2025-06-10'), [pay('ali', 3, 2026)], today)).toBe('due');
  });
  it('paid when the next due day is only coming up', () => {
    expect(rentStatus(student('ali', '2025-06-15'), [pay('ali', 2, 2026, { paid: true, paidAmount: 10000 })], today)).toBe('paid');
  });
});
