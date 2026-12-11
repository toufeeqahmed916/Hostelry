import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, inputClass } from '../../../components/ui/Field';
import { MoneyInput } from '../../../components/ui/inputs';
import { setExtraCharge } from '../../../lib/payments';
import { formatPKR } from '../../../utils/format';
import type { Payment } from '../../../types';

// Extra charges on this month's rent: the owner types an amount and what it
// is for (gas, internet, fine...). It is added to what the tenant owes.
export default function ExtraCharge({ payment, hostelId }: { payment: Payment; hostelId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setAmount(payment.extraCharges);
      setNote(payment.extraNote ?? '');
    }
  }, [open, payment.extraCharges, payment.extraNote]);

  const mut = useMutation({
    mutationFn: (v: { amount: number; note: string }) => setExtraCharge(payment, v.amount, v.note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      setOpen(false);
    },
    meta: { successMessage: t('extra.saved') },
  });

  const has = payment.extraCharges > 0;

  return (
    <>
      {has ? (
        <button
          onClick={() => setOpen(true)}
          className="mt-3 w-full flex items-center gap-2 rounded-2xl bg-surface-container-low px-3 py-2 text-start"
        >
          <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined" style={{ fontSize: 17 }}>add_card</span>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-xs text-on-surface-variant">{t('extra.title')}</span>
            <span className="block text-body-sm font-semibold truncate">
              {formatPKR(payment.extraCharges)}{payment.extraNote ? ` · ${payment.extraNote}` : ''}
            </span>
          </span>
          <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 18 }}>edit</span>
        </button>
      ) : (
        <button onClick={() => setOpen(true)} className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add_circle</span>
          {t('extra.add')}
        </button>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t('extra.title')}>
        <p className="text-body-sm text-on-surface-variant mb-3">{t('extra.hint')}</p>
        <Field label={t('extra.amount')}>
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        <Field label={t('extra.note')}>
          <input className={inputClass} value={note} maxLength={80} placeholder={t('extra.notePlaceholder')} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex gap-2 mt-2">
          {has && (
            <button
              onClick={() => mut.mutate({ amount: 0, note: '' })}
              disabled={mut.isPending}
              className="px-4 py-3 rounded-full bg-error-container text-error text-sm font-bold disabled:opacity-50"
            >
              {t('extra.remove')}
            </button>
          )}
          <button
            onClick={() => mut.mutate({ amount, note })}
            disabled={mut.isPending || (amount <= 0 && !has)}
            className="flex-1 py-3 rounded-full bg-primary text-on-primary text-sm font-bold disabled:opacity-50"
          >
            {t('common.save')}
          </button>
        </div>
      </Modal>
    </>
  );
}
