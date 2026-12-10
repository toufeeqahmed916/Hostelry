import { describe, expect, it } from 'vitest';
import { searchAll } from './search';
import type { Guest, Room, Staff, Student } from '../types';

const st = (id: string, name: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: 'h', name, roomId: 'r1', roomName: '101', bed: 'Bed A', rent: 10000, joinDate: '2026-01-01', active: true, payMethod: 'Cash', createdAt: '', ...extra,
});
const data = {
  students: [
    st('1', 'Ali Raza', { phone: '923001234567', cnic: '35202-1234567-1' }),
    st('2', 'Bilal Ali', { active: false }),
    st('3', 'Usman', { guardianPhone: '923451112222' }),
  ],
  guests: [{ id: 'g', hostelId: 'h', name: 'Guest Khan', phone: '03219998888', roomId: 'r1', roomName: '101', bed: 'Bed C', dailyRate: 1, days: 1, totalAmount: 1, checkInDate: '', checkOutDate: '', active: true, createdAt: '' } as Guest],
  staff: [{ id: 's', hostelId: 'h', name: 'Aslam', role: 'Cook', salary: 1, active: true, createdAt: '' } as Staff],
  rooms: [{ id: 'r1', hostelId: 'h', name: '101', beds: 3, floor: 1, type: 'Shared', branch: '', createdAt: '' } as Room],
};
const labels = { room: (n: string) => `Room ${n}`, left: 'Left', staff: 'Staff' };
const ids = (q: string) => searchAll(q, data, labels).map((r) => r.id);

describe('searchAll', () => {
  it('finds by name, best match and active tenants first', () => {
    expect(ids('ali')).toEqual(['1', '2']);
  });
  it('finds by phone however it is typed', () => {
    expect(ids('0300-1234567')).toEqual(['1']);
    expect(ids('+92 300 123')).toEqual(['1']);
    expect(ids('0345111')).toEqual(['3']); // guardian phone
    expect(ids('03219998')).toEqual(['g']);
  });
  it('finds by CNIC with or without dashes', () => {
    expect(ids('3520212345')).toEqual(['1']);
    expect(ids('35202-12345')).toEqual(['1']);
  });
  it('finds rooms, staff and everyone in a room', () => {
    expect(ids('101')).toContain('r1');
    expect(ids('101').length).toBe(5);
    expect(ids('cook')).toEqual(['s']);
  });
  it('needs at least 2 letters', () => {
    expect(ids('a')).toEqual([]);
  });
});
