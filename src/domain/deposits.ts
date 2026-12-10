import type { DepositEntry } from '../types';

// Security deposit ledger. Money received adds to what is held; deductions
// (damage, unpaid rent) and refunds take it away. Never below zero.

export const depositHeld = (entries: DepositEntry[], studentId?: string): number => {
  const total = entries
    .filter((e) => !studentId || e.studentId === studentId)
    .reduce((sum, e) => sum + (e.kind === 'received' ? e.amount : -e.amount), 0);
  return Math.max(0, total);
};

// Deposits held for every tenant, keyed by tenant id (only those above zero).
export const depositsByTenant = (entries: DepositEntry[]): Map<string, number> => {
  const map = new Map<string, number>();
  for (const e of entries) map.set(e.studentId, (map.get(e.studentId) ?? 0) + (e.kind === 'received' ? e.amount : -e.amount));
  for (const [k, v] of map) if (v <= 0) map.delete(k);
  return map;
};

// What happens to the deposit when a tenant leaves.
export interface SettlementInput {
  deposit: number; // held now
  unpaidRent: number;
  electricity: number;
  damages: number;
  other: number;
}

export interface Settlement {
  charges: number; // everything the tenant owes
  fromDeposit: number; // part of the charges paid out of the deposit
  refund: number; // deposit money given back to the tenant
  stillDue: number; // what the tenant must still pay after the deposit is used up
}

const clean = (n: number) => Math.max(0, Math.round(Number.isFinite(n) ? n : 0));

export function settle(i: SettlementInput): Settlement {
  const deposit = clean(i.deposit);
  const charges = clean(i.unpaidRent) + clean(i.electricity) + clean(i.damages) + clean(i.other);
  const fromDeposit = Math.min(deposit, charges);
  return { charges, fromDeposit, refund: deposit - fromDeposit, stillDue: charges - fromDeposit };
}

// Months covered when a new tenant pays `count` months of rent up front,
// starting with the joining month.
export const advanceMonths = (joinDate: string, count: number): { month: number; year: number }[] => {
  const [y, m] = joinDate.split('-').map(Number);
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => {
    const idx = (m - 1) + i;
    return { month: (idx % 12) + 1, year: y + Math.floor(idx / 12) };
  });
};
