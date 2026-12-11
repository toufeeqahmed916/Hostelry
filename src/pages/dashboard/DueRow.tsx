import { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { bedShort } from '../../utils/beds';

// One tenant who owes, on one line: who, how much, how late, then
// round Call / WhatsApp / Mark paid buttons. Tap the name to open the tenant.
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

  const tone = item.bucket === 'overdue' ? 'text-error' : item.bucket === 'today' ? 'text-pending-amber' : 'text-on-surface-variant';
  const icon = 'w-8 h-8 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform';

  return (
    <li className="py-3 flex items-center gap-1.5">
      <Link to={`/students/${student.id}`} className="flex items-center gap-3 flex-1 min-w-0 me-1.5">
        <span className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 ${item.bucket === 'overdue' ? 'bg-error/10 text-error' : 'bg-surface-container'}`}>
          {getInitials(student.name)}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-body-sm font-bold truncate">{student.name}</span>
          <span className="block text-xs truncate">
            <span className="font-bold">{formatPKR(item.outstanding)}</span>
            <span className={`font-semibold ${tone}`}> · {when}</span>
          </span>
          <span className="block text-[11px] text-on-surface-variant truncate">
            {[student.roomName, student.bed && t('dues.bed', { bed: bedShort(student.bed) }), alreadyPaid > 0 && t('dues.paidSoFar', { amount: formatPKR(alreadyPaid) })].filter(Boolean).join(' · ')}
          </span>
        </span>
      </Link>

      {student.phone && (
        <a href={`tel:${student.phone}`} aria-label={t('dues.call')} className={`${icon} bg-surface-container`}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>call</span>
        </a>
      )}
      {waLink && (
        <a href={waLink} target="_blank" rel="noreferrer" aria-label={t('dues.whatsapp')} className={`${icon} bg-success-green/10 text-success-green`}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
        </a>
      )}
      <button onClick={() => setOpen(true)} aria-label={t('finance.markPaid')} title={t('finance.markPaid')} className={`${icon} bg-primary text-on-primary`}>
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>check</span>
      </button>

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
