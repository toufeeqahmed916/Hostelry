import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/Field';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { recordPartialPayment } from '../../lib/payments';
import { todayISO } from '../../lib/errors';
import type { Period } from '../../domain/period';
import type { Payment, Student } from '../../types';
import { formatDate, formatPKR, getInitials } from '../../utils/format';
import { useAuth } from '../../contexts/AuthContext';
import { useReminders } from '../../hooks/useReminders';
import { useReceipts } from '../../hooks/useReceipts';
import type { CollectValues } from '../../components/PartialPaymentModal';

// One tenant's rent for the selected month (or lifetime total when period is null).
export default function RentRow({
  student, payment, period, hostelId, onChanged,
}: {
  student: Student; payment: Payment | undefined; period: Period | null; hostelId: string; onChanged: () => void;
}) {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const reminders = useReminders();
  const receipts = useReceipts();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const paid = period ? !!payment?.paid : undefined; // undefined in lifetime view
  const amount = payment?.amount ?? student.rent;
  const remaining = payment ? payment.amount - payment.paidAmount : amount;
  const isPartiallyPaid = !!payment && !payment.paid && payment.paidAmount > 0;
  const reminderLink =
    period && !paid ? reminders.link({ student, amount: remaining, month: period.month, year: period.year }) : null;

  const payMut = useMutation({
    mutationFn: (vars: CollectValues) =>
      recordPartialPayment(hostelId, student.id, period!.month, period!.year, payment!.amount, vars.collected, todayISO(), vars.promiseDate, {
        mode: vars.mode,
        tid: vars.tid,
        proof: vars.proof,
        organizationId: hostel?.organizationId,
      }),
    onSuccess: (paymentId, vars) => {
      onChanged();
      setPayModalOpen(false);
      void receipts.rentReceipt({
        student, month: period!.month, year: period!.year, paymentId, mode: vars.mode, tid: vars.tid,
        received: vars.collected - (payment?.paidAmount ?? 0), balance: Math.max(0, payment!.amount - vars.collected),
      });
    },
    meta: { successMessage: t('finance.paymentSaved') },
  });

  const statusText =
    paid === undefined
      ? t('finance.lifetimeTotal')
      : paid && payment?.paidDate
        ? t('finance.paidOn', { date: formatDate(payment.paidDate) })
        : isPartiallyPaid
          ? t('finance.collectedSoFar', { amount: formatPKR(payment!.paidAmount) })
          : t('finance.notPaidYet');

  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-sm shrink-0">{getInitials(student.name)}</div>
      <div className="flex-1 min-w-0">
        <p className="font-body-sm text-body-sm font-bold truncate">{student.name}</p>
        <p className="text-xs text-on-surface-variant truncate">{[student.roomName, statusText].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-bold text-body-sm">{formatPKR(amount)}</span>
        {paid !== undefined && (
          <Badge tone={paid ? 'success' : isPartiallyPaid ? 'amber' : 'error'}>{paid ? t('common.paid') : isPartiallyPaid ? t('finance.partial') : t('common.unpaid')}</Badge>
        )}
        {period && payment && !payment.paid && (
          <>
            <button onClick={() => setPayModalOpen(true)} className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              {isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
            </button>
            {reminderLink && (
              <a href={reminderLink} target="_blank" rel="noreferrer" aria-label={t('finance.sendReminder')} className="p-1.5 rounded-full bg-success-green/10">
                <span className="material-symbols-outlined text-success-green" style={{ fontSize: 18 }}>chat</span>
              </a>
            )}
          </>
        )}
      </div>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={remaining}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(v) => payMut.mutate({ ...v, collected: payment.paidAmount + v.collected })}
        />
      )}
    </div>
  );
}
