import { describe, expect, it } from 'vitest';
import { advanceMonths, depositHeld, depositsByTenant, settle } from './deposits';
import type { DepositEntry } from '../types';

const e = (studentId: string, kind: DepositEntry['kind'], amount: number): DepositEntry => ({
  id: Math.random().toString(), hostelId: 'h', studentId, kind, amount, entryDate: '2026-03-01', createdAt: '',
});

describe('depositHeld', () => {
  const entries = [e('a', 'received', 10000), e('a', 'deducted', 2500), e('b', 'received', 5000), e('b', 'refunded', 5000)];
  it('adds received and takes away deductions and refunds', () => {
    expect(depositHeld(entries, 'a')).toBe(7500);
    expect(depositHeld(entries, 'b')).toBe(0);
    expect(depositHeld(entries)).toBe(7500);
  });
  it('never goes below zero', () => {
    expect(depositHeld([e('a', 'refunded', 100)], 'a')).toBe(0);
  });
  it('lists only tenants with money held', () => {
    expect([...depositsByTenant(entries)]).toEqual([['a', 7500]]);
  });
});

describe('settle', () => {
  it('refunds what is left after charges', () => {
    expect(settle({ deposit: 10000, unpaidRent: 3000, electricity: 800, damages: 0, other: 200 })).toEqual({
      charges: 4000, fromDeposit: 4000, refund: 6000, stillDue: 0,
    });
  });
  it('asks for the rest when charges are more than the deposit', () => {
    expect(settle({ deposit: 5000, unpaidRent: 8000, electricity: 0, damages: 1000, other: 0 })).toEqual({
      charges: 9000, fromDeposit: 5000, refund: 0, stillDue: 4000,
    });
  });
  it('ignores negative and empty values', () => {
    expect(settle({ deposit: 1000, unpaidRent: -50, electricity: NaN, damages: 0, other: 0 }).refund).toBe(1000);
  });
});

describe('advanceMonths', () => {
  it('starts at the joining month and crosses the year end', () => {
    expect(advanceMonths('2026-11-20', 3)).toEqual([{ month: 11, year: 2026 }, { month: 12, year: 2026 }, { month: 1, year: 2027 }]);
  });
  it('is empty for zero', () => {
    expect(advanceMonths('2026-11-20', 0)).toEqual([]);
  });
});
