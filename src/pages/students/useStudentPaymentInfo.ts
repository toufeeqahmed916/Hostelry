import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ConfirmOptions } from '../../components/ui/ConfirmDialog';
import { getAllPayments, recordPartialPayment } from '../../lib/payments';
import { todayISO } from '../../lib/errors';
import { isDueYet, isPaymentOverdue } from '../../domain/rentCycle';
import { buildWhatsAppLink, rentReminderMessage } from '../../utils/whatsapp';
import { monthName } from '../../utils/format';
import type { Student } from '../../types';

export type RentStatus = 'paid' | 'partial' | 'overdue' | 'unpaid' | 'upcoming' | 'inactive';

// This month's payment state for one tenant. Reads from the shared
// "all payments" list (one request for the whole page) instead of one
// request per tenant, which matters on slow mobile data.
export function useStudentPaymentInfo(student: Student, hostelId: string, month: number, year: number) {
  const qc = useQueryClient();
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const payment = paymentsQ.data?.find((p) => p.studentId === student.id && p.month === month && p.year === year) ?? null;

  const payMut = useMutation({
    mutationFn: (vars: { collected: number; promiseDate: string | null }) =>
      recordPartialPayment(hostelId, student.id, month, year, payment!.amount, vars.collected, todayISO(), vars.promiseDate),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payments-all', hostelId] }),
    meta: { successMessage: 'Payment saved' },
  });

  const overdue = payment ? isPaymentOverdue(student.joinDate, month, year, payment.paid) : false;
  const dueYet = isDueYet(student.joinDate, month, year);
  const isPartiallyPaid = !!payment && !payment.paid && payment.paidAmount > 0;
  const reminderLink =
    payment && !payment.paid
      ? buildWhatsAppLink(student.phone, rentReminderMessage(student.name, payment.amount - payment.paidAmount, monthName(month), year))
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
    title: `Mark ${name} as left?`,
    message: 'Their payment history stays saved. You can reactivate them any time.',
    confirmLabel: 'Mark as left',
    danger: true,
  });
