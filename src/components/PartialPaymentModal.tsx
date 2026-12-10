import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './ui/Modal';
import { Field, inputClass } from './ui/Field';
import { MoneyInput } from './ui/inputs';
import { todayISO, validateAmount } from '../domain/validation';
import { formatPKR } from '../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  studentName: string;
  amount: number;
  carriedAmount: number;
  onSubmit: (collected: number, promiseDate: string | null) => void;
  submitting: boolean;
}

// Lets the owner collect the full amount or just part of it — the
// remainder automatically rolls into next month's due amount (see
// rollForwardAndCreatePayment). Matches the mobile app's payment flow.
export default function PartialPaymentModal({ open, onClose, studentName, amount, carriedAmount, onSubmit, submitting }: Props) {
  const { t } = useTranslation();
  const [collected, setCollected] = useState(amount);
  const [promiseDate, setPromiseDate] = useState('');

  useEffect(() => {
    if (open) { setCollected(amount); setPromiseDate(''); }
  }, [open, amount]);

  const isPartial = collected < amount;
  // Whole rupees only; the box already stops amounts above what is due.
  const error = collected > 0 ? validateAmount(collected, { label: t('common.amount') }) : null;

  return (
    <Modal open={open} onClose={onClose} title={t('payment.recordTitle', { name: studentName })}>
      <div className="mb-4 bg-surface-container-low rounded-xl p-3">
        <div className="flex justify-between text-body-sm">
          <span className="text-on-surface-variant">{t('payment.amountDue')}</span>
          <span className="font-bold">{formatPKR(amount)}</span>
        </div>
        {carriedAmount > 0 && (
          <p className="text-xs text-pending-amber mt-1">{t('payment.includesCarried', { amount: formatPKR(carriedAmount) })}</p>
        )}
      </div>

      <Field label={t('payment.collectedNow')} error={error}>
        <MoneyInput
          max={amount}
          value={collected}
          error={error}
          onChange={(v) => setCollected(Math.min(amount, Math.max(0, v)))}
        />
      </Field>

      {isPartial && (
        <>
          <p className="text-xs text-error mb-3">
            {t('payment.remainderRolls', { amount: formatPKR(amount - collected) })}
          </p>
          <Field label={t('payment.promiseDate')}>
            <input type="date" min={todayISO()} className={inputClass} value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} />
          </Field>
        </>
      )}

      <button
        onClick={() => onSubmit(collected, promiseDate || null)}
        disabled={submitting || collected <= 0 || !!error}
        className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50 mt-1"
      >
        {submitting ? t('common.saving') : isPartial ? t('payment.savePartial') : t('payment.markFullyPaid')}
      </button>
    </Modal>
  );
}
