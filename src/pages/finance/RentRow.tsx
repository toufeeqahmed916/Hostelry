import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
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

// One tenant's rent for the selected month (or lifetime total when period is null),
// on one line with round WhatsApp and Mark paid buttons.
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

  const state = paid === undefined ? null : paid ? 'paid' : isPartiallyPaid ? 'partial' : 'unpaid';
  const TONE = { paid: 'text-success-green', partial: 'text-pending-amber', unpaid: 'text-error' } as const;
  const TILE = { paid: 'bg-tint-green text-ink-green', partial: 'bg-tint-amber text-ink-amber', unpaid: 'bg-tint-red text-ink-red' } as const;
  const round = 'w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform';

  return (
    <div className="flex items-center gap-3 px-md py-3">
      <Link to={`/students/${student.id}`} className="flex items-center gap-3 flex-1 min-w-0">
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${state ? TILE[state] : 'bg-surface-container'}`}>{getInitials(student.name)}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-body-sm font-bold truncate">{student.name}</span>
          <span className="block text-xs text-on-surface-variant truncate">{[student.roomName, statusText].filter(Boolean).join(' · ')}</span>
        </span>
      </Link>
      <span className="text-end shrink-0">
        <span className="block font-bold text-body-sm">{formatPKR(amount)}</span>
        {state && (
          <span className={`block text-[11px] font-semibold ${TONE[state]}`}>
            {state === 'paid' ? t('common.paid') : state === 'partial' ? t('finance.partial') : t('common.unpaid')}
          </span>
        )}
      </span>
      {period && payment && !payment.paid && (
        <>
          {reminderLink && (
            <a href={reminderLink} target="_blank" rel="noreferrer" aria-label={t('finance.sendReminder')} className={`${round} bg-success-green/10 text-success-green`}>
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
            </a>
          )}
          <button
            onClick={() => setPayModalOpen(true)}
            aria-label={isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
            title={isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
            className={`${round} bg-primary text-on-primary`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>check</span>
          </button>
        </>
      )}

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
