import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ConfirmOptions } from '../../components/ui/ConfirmDialog';
import { getAllPayments, recordPartialPayment } from '../../lib/payments';
import { todayISO } from '../../lib/errors';
import { isDueYet, isPaymentOverdue } from '../../domain/rentCycle';
import { useAuth } from '../../contexts/AuthContext';
import { useReminders } from '../../hooks/useReminders';
import { useReceipts } from '../../hooks/useReceipts';
import type { PayMode, Student } from '../../types';
import i18n from '../../i18n';

export type RentStatus = 'paid' | 'partial' | 'overdue' | 'unpaid' | 'upcoming' | 'inactive';

// This month's payment state for one tenant. Reads from the shared
// "all payments" list (one request for the whole page) instead of one
// request per tenant, which matters on slow mobile data.
export function useStudentPaymentInfo(student: Student, hostelId: string, month: number, year: number) {
  const qc = useQueryClient();
  const { hostel } = useAuth();
  const reminders = useReminders();
  const receipts = useReceipts();
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const payment = paymentsQ.data?.find((p) => p.studentId === student.id && p.month === month && p.year === year) ?? null;

  const payMut = useMutation({
    // `collected` = the month's total collected so far (earlier + now).
    mutationFn: (vars: { collected: number; promiseDate: string | null; mode?: PayMode; tid?: string | null; proof?: File | null }) =>
      recordPartialPayment(hostelId, student.id, month, year, payment!.amount, vars.collected, todayISO(), vars.promiseDate, {
        mode: vars.mode,
        tid: vars.tid,
        proof: vars.proof,
        organizationId: hostel?.organizationId,
      }),
    onSuccess: (paymentId, vars) => {
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      void receipts.rentReceipt({
        student, month, year, paymentId, mode: vars.mode, tid: vars.tid,
        received: vars.collected - (payment?.paidAmount ?? 0), balance: Math.max(0, (payment?.amount ?? 0) - vars.collected),
      });
    },
    meta: { successMessage: i18n.t('finance.paymentSaved') },
  });

  const overdue = payment ? isPaymentOverdue(student.joinDate, month, year, payment.paid) : false;
  const dueYet = isDueYet(student.joinDate, month, year);
  const isPartiallyPaid = !!payment && !payment.paid && payment.paidAmount > 0;
  const reminderLink =
    payment && !payment.paid
      ? reminders.link({ student, amount: payment.amount - payment.paidAmount, month, year })
      : null;

  const status: RentStatus = !student.active
    ? 'inactive'
    : payment?.paid
      ? 'paid'
      : isPartiallyPaid
        ? 'partial'
        : overdue
          ? 'overdue'
          : dueYet
            ? 'unpaid'
            : 'upcoming';

  return { payment, payMut, overdue, dueYet, isPartiallyPaid, reminderLink, status };
}

// Same confirmation everywhere a tenant is marked as left.
export const confirmMarkLeft = (confirm: (o: ConfirmOptions) => Promise<boolean>, name: string) =>
  confirm({
    title: i18n.t('tenants.markLeftTitle', { name }),
    message: i18n.t('tenants.markLeftMessage'),
    confirmLabel: i18n.t('tenants.markLeft'),
    danger: true,
  });
