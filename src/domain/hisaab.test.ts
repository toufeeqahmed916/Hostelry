import { describe, expect, it } from 'vitest';
import { buildHisaab } from './hisaab';
import type { DepositEntry, Expense, Guest, Payment, Student } from '../types';

const student = (id: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: 'h', name: id, roomId: 'r', roomName: '101', bed: 'A', rent: 10000, joinDate: '2026-01-05', active: true, payMethod: 'Cash', createdAt: '', ...extra,
});
const pay = (studentId: string, extra: Partial<Payment> = {}): Payment => ({
  id: studentId, hostelId: 'h', studentId, month: 3, year: 2026, amount: 10000, paid: false, paidAmount: 0,
  carriedAmount: 0, extraCharges: 0, rolledForward: false, createdAt: '', ...extra,
});
const expense = (category: string, amount: number, date = '2026-03-10'): Expense => ({ id: category + date, hostelId: 'h', category, amount, date, paid: true, createdAt: '' });
const guest = (total: number, checkInDate: string): Guest => ({
  id: checkInDate, hostelId: 'h', name: 'g', roomId: 'r', bed: 'B', dailyRate: 1000, days: total / 1000, totalAmount: total, checkInDate, checkOutDate: checkInDate, active: false, createdAt: '',
});
const dep = (kind: DepositEntry['kind'], amount: number, entryDate: string): DepositEntry => ({ id: kind + entryDate, hostelId: 'h', studentId: 'ali', kind, amount, entryDate, createdAt: '' });

const march = { month: 3, year: 2026 };

describe('buildHisaab', () => {
  const h = buildHisaab(march, {
    students: [student('ali'), student('bilal'), student('later', { joinDate: '2026-05-01' })],
    payments: [
      pay('ali', { amount: 11500, extraCharges: 1500, paidAmount: 11500, paid: true }),
      pay('bilal', { paidAmount: 4000 }),
      pay('ali', { id: 'feb', month: 2, paidAmount: 10000, paid: true }),
    ],
    guests: [guest(3000, '2026-03-20'), guest(5000, '2026-04-02')],
    expenses: [expense('Electricity', 7000), expense('Staff Salary', 20000), expense('Staff Advance', 2000), expense('Food', 9000), expense('Food', 1000, '2026-04-01')],
    deposits: [dep('received', 10000, '2026-01-05'), dep('refunded', 4000, '2026-04-02')],
  });

  it('adds up rent for the month, with extras', () => {
    expect(h.rentDue).toBe(21500);
    expect(h.rentCollected).toBe(15500);
    expect(h.extraCharges).toBe(1500);
  });

  it('lists who still owes, biggest first', () => {
    expect(h.owed).toEqual([{ studentId: 'bilal', name: 'bilal', room: '101', owed: 6000 }]);
    expect(h.rentPending).toBe(6000);
  });

  it('counts only guests who checked in that month', () => {
    expect(h.guestIncome).toBe(3000);
    expect(h.totalIn).toBe(18500);
  });

  it('keeps salaries apart from other expenses', () => {
    expect(h.salaries).toBe(22000);
    expect(h.expenses).toEqual([{ category: 'Food', amount: 9000 }, { category: 'Electricity', amount: 7000 }]);
    expect(h.totalOut).toBe(38000);
    expect(h.profit).toBe(18500 - 38000);
  });

  it('shows deposits held at the end of the month', () => {
    expect(h.depositsHeld).toBe(10000);
  });
});
