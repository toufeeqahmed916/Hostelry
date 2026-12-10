import { addDepositEntry } from './deposits';
import { recordPartialPayment } from './payments';
import { deactivateStudent } from './tenants';
import { todayISO } from './errors';
import { settle, type SettlementInput } from '../domain/deposits';
import type { ReceiptLine } from './receipts';
import type { Payment } from '../types';

// Open (unpaid, not carried forward) rent rows for a tenant, oldest first.
export const openRentRows = (studentId: string, payments: Payment[]) =>
  payments
    .filter((p) => p.studentId === studentId && !p.paid && !p.rolledForward && p.amount > p.paidAmount)
    .sort((a, b) => a.year - b.year || a.month - b.month);

// Checkout: uses the deposit for what the tenant owes (rent first), gives
// back the rest, marks the tenant as left, and returns the slip lines.
export async function checkoutTenant(
  hostelId: string,
  studentId: string,
  input: SettlementInput & { otherNote?: string },
  payments: Payment[]
) {
  const today = todayISO();
  const result = settle(input);

  if (result.fromDeposit > 0) await addDepositEntry(hostelId, studentId, 'deducted', result.fromDeposit, 'checkout', today);
  if (result.refund > 0) await addDepositEntry(hostelId, studentId, 'refunded', result.refund, 'checkout', today);

  // Rent paid out of the deposit is marked as collected, oldest month first.
  let forRent = Math.min(result.fromDeposit, Math.max(0, Math.round(input.unpaidRent)));
  for (const row of openRentRows(studentId, payments)) {
    if (forRent <= 0) break;
    const part = Math.min(forRent, row.amount - row.paidAmount);
    await recordPartialPayment(hostelId, studentId, row.month, row.year, row.amount, row.paidAmount + part, today, null);
    forRent -= part;
  }

  await deactivateStudent(studentId);

  const lines: ReceiptLine[] = [{ type: 'deposit', amount: Math.max(0, Math.round(input.deposit)) }];
  if (input.unpaidRent > 0) lines.push({ type: 'unpaidRent', amount: Math.round(input.unpaidRent) });
  if (input.electricity > 0) lines.push({ type: 'electricity', amount: Math.round(input.electricity) });
  if (input.damages > 0) lines.push({ type: 'damages', amount: Math.round(input.damages) });
  if (input.other > 0) lines.push({ type: 'other', amount: Math.round(input.other), note: input.otherNote?.trim() || undefined });
  if (result.fromDeposit > 0) lines.push({ type: 'fromDeposit', amount: result.fromDeposit });
  return { ...result, lines };
}
