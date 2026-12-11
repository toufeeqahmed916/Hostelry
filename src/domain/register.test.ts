import { describe, expect, it } from 'vitest';
import { buildRegister, registerTable, toTsv } from './register';
import type { Guest, Student } from '../types';

const student = (id: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: 'h', name: id, roomId: 'r', roomName: '101', bed: 'A', rent: 10000, joinDate: '2026-01-05', active: true, payMethod: 'Cash', createdAt: '', ...extra,
});
const guest = (id: string, extra: Partial<Guest> = {}): Guest => ({
  id, hostelId: 'h', name: id, roomId: 'r', roomName: '201', bed: 'C', dailyRate: 1500, days: 2, totalAmount: 3000,
  checkInDate: '2026-03-08', checkOutDate: '2026-03-10', active: true, createdAt: '', ...extra,
});

const students = [
  student('ali', { cnic: '3520212345671', fatherName: 'Aslam', homeAddress: 'Lahore', phone: '923001234567', cnicFrontPath: 'f', cnicBackPath: 'b' }),
  student('bilal', { joinDate: '2026-03-02' }),
  student('old', { active: false, leftMonth: 2, leftYear: 2026 }),
];
const guests = [guest('kashif', { phone: '923331234567' }), guest('gone', { active: false, checkInDate: '2026-02-01', checkOutDate: '2026-02-03' })];

describe('buildRegister', () => {
  it('"staying now" shows active tenants and guests, newest first', () => {
    const rows = buildRegister(students, guests, 'now', '2026-03-15');
    expect(rows.map((r) => r.name)).toEqual(['kashif', 'bilal', 'ali']);
  });

  it('"this month" shows everyone who checked in this month', () => {
    expect(buildRegister(students, guests, 'month', '2026-03-15').map((r) => r.name)).toEqual(['kashif', 'bilal']);
  });

  it('formats the CNIC and spots missing police details', () => {
    const [ali] = buildRegister(students, [], 'all', '2026-03-15').filter((r) => r.id === 'ali');
    expect(ali.cnic).toBe('35202-1234567-1');
    expect(ali.missing).toEqual([]);
    expect(ali.cnicPhotos).toBe(true);
    const kashif = buildRegister([], guests, 'now', '2026-03-15')[0];
    expect(kashif.missing).toEqual(['cnic', 'fatherName', 'address']);
  });

  it('makes a table for Excel, with "staying" or the month a tenant left', () => {
    const rows = buildRegister(students, [], 'all', '2026-03-15');
    const table = registerTable(rows, { headers: ['h'], tenant: 'Tenant', guest: 'Guest', staying: 'Staying' });
    expect(table[0]).toEqual(['h']);
    expect(table.find((r) => r[1] === 'old')?.[9]).toBe('2026-02');
    expect(table.find((r) => r[1] === 'ali')?.[9]).toBe('Staying');
    expect(toTsv([['a\tb', 'c']])).toBe('a b\tc');
  });
});
