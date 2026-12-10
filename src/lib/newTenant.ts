import { createStudent } from './tenants';
import { recordPartialPayment, refreshRentRows } from './payments';
import { addDepositEntry } from './deposits';
import { todayISO } from './errors';
import { advanceMonths } from '../domain/deposits';
import type { ReceiptKind, ReceiptLine } from './receipts';
import type { NewTenant } from '../pages/students/AddTenantWizard';

// Saves a new tenant and any money taken at joining:
//   1. the tenant
//   2. their rent rows (so earlier months show up straight away)
//   3. the security deposit, in the deposit ledger
//   4. rent paid in advance, month by month from the joining month
// Returns what the joining receipt should show.
// `refresh: false` when adding many at once (import): call refreshRentRows once at the end.
export async function addTenant(hostelId: string, v: NewTenant, { refresh = true } = {}) {
  const id = await createStudent(hostelId, { ...v.student, active: true });
  if (refresh) await refreshRentRows(hostelId).catch(() => undefined);

  const lines: ReceiptLine[] = [];
  const today = todayISO();

  if (v.deposit > 0) {
    await addDepositEntry(hostelId, id, 'received', v.deposit, null, today);
    lines.push({ type: 'deposit', amount: v.deposit });
  }

  let lastPaymentId: string | undefined;
  const months = v.student.rent > 0 ? advanceMonths(v.student.joinDate, v.monthsPaid) : [];
  for (const { month, year } of months) {
    lastPaymentId = await recordPartialPayment(hostelId, id, month, year, v.student.rent, v.student.rent, today, null, {
      mode: v.mode,
      tid: v.tid,
    });
    lines.push({ type: 'rent', amount: v.student.rent, month, year });
  }

  const kind: ReceiptKind = months.length > 1 ? 'advance' : months.length === 1 ? 'rent' : 'deposit';
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return { id, lines, kind, total, paymentId: lastPaymentId ?? null, firstMonth: months[0] ?? null };
}
