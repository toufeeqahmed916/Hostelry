import { describe, expect, it } from 'vitest';
import { buildHealth, buildMorningSummary, buildVacancy, gradeOf, previousPeriod } from './growth';
import type { Expense, Guest, Payment, Room, Student } from '../types';

const room = (id: string, beds: number, type: Room['type'] = 'Shared'): Room => ({ id, hostelId: 'h', name: id, beds, floor: 1, type, branch: '', createdAt: '' });
const student = (id: string, roomId: string, bed: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: 'h', name: id, roomId, roomName: roomId, bed, rent: 10000, joinDate: '2026-01-05', active: true, payMethod: 'Cash', createdAt: '', ...extra,
});
const guest = (id: string, roomId: string, bed: string, checkOutDate: string, active = true): Guest => ({
  id, hostelId: 'h', name: id, roomId, bed, dailyRate: 1000, days: 2, totalAmount: 2000, checkInDate: '2026-03-01', checkOutDate, active, createdAt: '',
});
const pay = (studentId: string, month: number, extra: Partial<Payment> = {}): Payment => ({
  id: studentId + month, hostelId: 'h', studentId, month, year: 2026, amount: 10000, paid: false, paidAmount: 0, carriedAmount: 0, extraCharges: 0, rolledForward: false, createdAt: '', ...extra,
});
const expense = (amount: number, date: string): Expense => ({ id: date + amount, hostelId: 'h', category: 'Food', amount, date, paid: true, createdAt: '' });

const rooms = [room('101', 3), room('102', 2, 'Double'), room('103', 1, 'Single')];
const students = [
  student('ali', '101', 'Bed A', { rent: 12000 }),
  student('bilal', '101', 'Bed B', { joinDate: '2026-01-10' }),
  student('cyrus', '102', 'Bed A', { rent: 9000 }),
  student('old', '103', 'Bed A', { active: false, leftMonth: 1, leftYear: 2026 }),
];
const guests = [guest('kashif', '102', 'Bed B', '2026-03-10')];

describe('buildVacancy', () => {
  it('counts free beds from tenants and guests, most free first', () => {
    const v = buildVacancy(rooms, students, guests);
    expect(v.freeBeds).toBe(2);
    expect(v.totalBeds).toBe(6);
    expect(v.rooms.map((r) => [r.name, r.free])).toEqual([['101', 1], ['103', 1]]);
    expect(v.byType).toEqual([{ type: 'Shared', free: 1 }, { type: 'Single', free: 1 }]);
    expect(v.rentFrom).toBe(9000);
  });
});

describe('buildMorningSummary', () => {
  it("gives today's dues, this month's money, free beds and guests leaving", () => {
    const s = buildMorningSummary(
      { students, guests, rooms, expenses: [], deposits: [], payments: [pay('ali', 3, { paidAmount: 12000, paid: true, amount: 12000 }), pay('bilal', 3), pay('cyrus', 3, { paidAmount: 4000 })] },
      new Date(2026, 2, 10)
    );
    expect(s.dues.today.map((d) => d.student.id)).toEqual(['bilal']);
    expect(s.dues.overdue.map((d) => d.student.id)).toEqual(['cyrus']);
    expect(s.collectedThisMonth).toBe(16000);
    expect(s.pendingThisMonth).toBe(16000);
    expect(s.freeBeds).toBe(2);
    expect(s.guestsLeavingToday.map((g) => g.id)).toEqual(['kashif']);
  });
});

describe('buildHealth', () => {
  const h = buildHealth({ month: 3, year: 2026 }, {
    students, guests, rooms, deposits: [],
    payments: [
      pay('ali', 3, { amount: 12000, paidAmount: 12000, paid: true }), pay('bilal', 3, { paidAmount: 2000 }), pay('cyrus', 3, { amount: 9000 }),
      pay('ali', 2, { amount: 12000, paidAmount: 12000, paid: true }),
    ],
    expenses: [expense(5000, '2026-03-04'), expense(20000, '2026-02-04')],
  });

  it('works out occupancy, collection and profit vs last month', () => {
    expect(h.beds).toBe(6);
    expect(h.bedsUsed).toBe(4);
    expect(h.occupancyPct).toBe(67);
    expect(h.collectionPct).toBe(45); // 14,000 of 31,000
    expect(h.profit).toBe(14000 + 2000 - 5000);
    expect(h.lastProfit).toBe(12000 - 20000);
    expect(h.profitChange).toBe(11000 - -8000);
  });

  it('lists the biggest dues first, max 3', () => {
    expect(h.topOverdue.map((o) => [o.name, o.owed])).toEqual([['cyrus', 9000], ['bilal', 8000]]);
  });

  it('grades the month', () => {
    expect(gradeOf(90, 85)).toBe('good');
    expect(gradeOf(70, 50)).toBe('ok');
    expect(gradeOf(40, 30)).toBe('low');
    expect(previousPeriod({ month: 1, year: 2026 })).toEqual({ month: 12, year: 2025 });
  });
});
