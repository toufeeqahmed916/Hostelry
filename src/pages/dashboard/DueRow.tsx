import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import PartialPaymentModal, { type CollectValues } from '../../components/PartialPaymentModal';
import { useAuth } from '../../contexts/AuthContext';
import { useReminders } from '../../hooks/useReminders';
import { useReceipts } from '../../hooks/useReceipts';
import { recordPartialPayment } from '../../lib/payments';
import { todayISO } from '../../lib/errors';
import type { DueItem } from '../../domain/collection';
import { formatDayMonth, formatPKR, getInitials } from '../../utils/format';

// One tenant who owes: who, how much, how late, and Call / WhatsApp / Mark paid.
export default function DueRow({ item }: { item: DueItem }) {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const qc = useQueryClient();
  const reminders = useReminders();
  const receipts = useReceipts();
  const [open, setOpen] = useState(false);
  const { student, payment, month, year } = item;
  const hostelId = hostel!.id;

  const rowAmount = payment?.amount ?? item.amountDue;
  const alreadyPaid = payment?.paidAmount ?? 0;
  const remaining = Math.max(0, rowAmount - alreadyPaid);
  const waLink = reminders.link({ student, amount: item.outstanding, month, year });

  const payMut = useMutation({
    mutationFn: (v: CollectValues) =>
      recordPartialPayment(hostelId, student.id, month, year, rowAmount, alreadyPaid + v.collected, todayISO(), v.promiseDate, {
        mode: v.mode,
        tid: v.tid,
        proof: v.proof,
        organizationId: hostel?.organizationId,
      }),
    onSuccess: (paymentId, v) => {
      setOpen(false);
      void receipts.rentReceipt({
        student, month, year, paymentId, mode: v.mode, tid: v.tid,
        received: v.collected, balance: Math.max(0, rowAmount - alreadyPaid - v.collected),
      });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      qc.invalidateQueries({ queryKey: ['activity', hostelId] });
    },
    meta: { successMessage: t('finance.paymentSaved') },
  });

  const when =
    item.bucket === 'overdue'
      ? t('dues.daysLate', { count: item.days })
      : item.bucket === 'today'
        ? t('dues.dueToday')
        : t('dues.dueIn', { count: item.days, date: formatDayMonth(item.dueDate) });

  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center font-bold text-sm shrink-0">
          {getInitials(student.name)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-body-sm font-bold truncate">{student.name}</p>
          <p className="text-xs text-on-surface-variant truncate">
            {[student.roomName, student.bed && t('dues.bed', { bed: student.bed })].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="text-end shrink-0">
          <p className="font-bold text-body-sm">{formatPKR(item.outstanding)}</p>
          <p className={`text-xs font-semibold ${item.bucket === 'overdue' ? 'text-error' : item.bucket === 'today' ? 'text-pending-amber' : 'text-on-surface-variant'}`}>
            {when}
          </p>
        </div>
      </div>
      {alreadyPaid > 0 && <p className="text-xs text-on-surface-variant mt-1 ms-[52px]">{t('dues.paidSoFar', { amount: formatPKR(alreadyPaid) })}</p>}

      <div className="flex gap-2 mt-2 ms-[52px]">
        {student.phone && (
          <a href={`tel:${student.phone}`} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full bg-surface-container text-xs font-semibold">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>call</span>
            {t('dues.call')}
          </a>
        )}
        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full bg-success-green/10 text-success-green text-xs font-semibold"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chat</span>
            {t('dues.whatsapp')}
          </a>
        )}
        <button
          onClick={() => setOpen(true)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full bg-primary text-on-primary text-xs font-semibold"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>check</span>
          {t('finance.markPaid')}
        </button>
      </div>

      <PartialPaymentModal
        open={open}
        onClose={() => setOpen(false)}
        studentName={student.name}
        amount={remaining}
        carriedAmount={payment?.carriedAmount ?? 0}
        submitting={payMut.isPending}
        onSubmit={(v) => payMut.mutate(v)}
      />
    </li>
  );
}
