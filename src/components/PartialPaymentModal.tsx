import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './ui/Modal';
import { Field, inputClass } from './ui/Field';
import { MoneyInput } from './ui/inputs';
import { todayISO, validateAmount } from '../domain/validation';
import { formatPKR } from '../utils/format';
import { PAY_MODES, type PayMode } from '../types';

// What the "Mark paid" sheet hands back. `collected` is the amount taken NOW.
export interface CollectValues {
  collected: number;
  promiseDate: string | null;
  mode: PayMode;
  tid: string | null;
  proof: File | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  studentName: string;
  amount: number; // what is still owed
  carriedAmount: number;
  onSubmit: (values: CollectValues) => void;
  submitting: boolean;
}

const MAX_PROOF_BYTES = 10 * 1024 * 1024; // photos are shrunk before upload

// Mark paid sheet: amount prefilled, Cash selected, so cash is two taps.
// Digital modes can add the TID and a screenshot. Less than the full amount
// = partial; the rest rolls into next month (see rollForwardAndCreatePayment).
export default function PartialPaymentModal({ open, onClose, studentName, amount, carriedAmount, onSubmit, submitting }: Props) {
  const { t } = useTranslation();
  const [collected, setCollected] = useState(amount);
  const [promiseDate, setPromiseDate] = useState('');
  const [mode, setMode] = useState<PayMode>('cash');
  const [tid, setTid] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setCollected(amount);
      setPromiseDate('');
      setMode('cash');
      setTid('');
      setProof(null);
      setProofError(null);
    }
  }, [open, amount]);

  const isPartial = collected < amount;
  const digital = mode !== 'cash';
  // Whole rupees only; the box already stops amounts above what is due.
  const error = collected > 0 ? validateAmount(collected, { label: t('common.amount') }) : null;

  const pickProof = (file: File | undefined) => {
    setProofError(null);
    if (!file) return;
    if (file.size > MAX_PROOF_BYTES) {
      setProofError(t('payment.proofTooBig'));
      return;
    }
    setProof(file);
  };

  const submit = () =>
    onSubmit({ collected, promiseDate: isPartial ? promiseDate || null : null, mode, tid: digital ? tid.trim() || null : null, proof: digital ? proof : null });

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
        <MoneyInput max={amount} value={collected} error={error} onChange={(v) => setCollected(Math.min(amount, Math.max(0, v)))} />
      </Field>

      {isPartial && (
        <>
          <p className="text-xs text-error mb-3">{t('payment.remainderRolls', { amount: formatPKR(amount - collected) })}</p>
          <Field label={t('payment.promiseDate')}>
            <input type="date" min={todayISO()} className={inputClass} value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} />
          </Field>
        </>
      )}

      <Field label={t('payment.mode')}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('payment.mode')}>
          {PAY_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`px-4 py-2 rounded-full text-body-sm font-semibold border transition-colors ${
                mode === m ? 'bg-primary text-on-primary border-primary' : 'border-border-subtle text-on-surface-variant'
              }`}
            >
              {t(`payment.modes.${m}`)}
            </button>
          ))}
        </div>
      </Field>

      {digital && (
        <>
          <Field label={t('payment.tid')}>
            <input
              className={inputClass}
              inputMode="text"
              autoCapitalize="characters"
              maxLength={40}
              placeholder={t('payment.tidPlaceholder')}
              value={tid}
              onChange={(e) => setTid(e.target.value)}
            />
          </Field>
          <Field label={t('payment.proof')}>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => pickProof(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center gap-3 border border-dashed border-border-subtle rounded-lg px-4 py-3 text-body-sm text-start"
            >
              <span className="material-symbols-outlined text-on-surface-variant">{proof ? 'check_circle' : 'add_photo_alternate'}</span>
              <span className="flex-1 truncate">{proof ? proof.name : t('payment.addProof')}</span>
              {proof && (
                <span
                  role="button"
                  aria-label={t('common.remove')}
                  onClick={(e) => { e.stopPropagation(); setProof(null); if (fileRef.current) fileRef.current.value = ''; }}
                  className="material-symbols-outlined text-on-surface-variant"
                >
                  close
                </span>
              )}
            </button>
            {proofError && <p className="text-xs text-error mt-1">{proofError}</p>}
          </Field>
        </>
      )}

      <button
        onClick={submit}
        disabled={submitting || collected <= 0 || !!error}
        className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50 mt-1"
      >
        {submitting ? t('common.saving') : isPartial ? t('payment.savePartial') : t('payment.markFullyPaid')}
      </button>
    </Modal>
  );
}
