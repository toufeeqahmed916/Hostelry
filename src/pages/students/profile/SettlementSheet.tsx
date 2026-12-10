import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, inputCls } from '../../../components/ui/Field';
import { MoneyInput } from '../../../components/ui/inputs';
import { useAuth } from '../../../contexts/AuthContext';
import { useReceipts } from '../../../hooks/useReceipts';
import { settle } from '../../../domain/deposits';
import { checkoutTenant, openRentRows } from '../../../lib/settlement';
import { formatPKR } from '../../../utils/format';
import type { Payment, Student } from '../../../types';

// Checkout: what the tenant owes, what comes out of the deposit, and what
// is given back. Saves it, marks the tenant as left and makes a slip.
export default function SettlementSheet({
  open, onClose, student, deposit, payments,
}: { open: boolean; onClose: () => void; student: Student; deposit: number; payments: Payment[] }) {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const qc = useQueryClient();
  const receipts = useReceipts();
  const owedRent = openRentRows(student.id, payments).reduce((s, p) => s + p.amount - p.paidAmount, 0);
  const [v, setV] = useState({ unpaidRent: owedRent, electricity: 0, damages: 0, other: 0, otherNote: '' });

  useEffect(() => {
    if (open) setV({ unpaidRent: owedRent, electricity: 0, damages: 0, other: 0, otherNote: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const r = settle({ deposit, ...v });

  const save = useMutation({
    mutationFn: () => checkoutTenant(hostel!.id, student.id, { deposit, ...v }, payments),
    onSuccess: (res) => {
      ['students', 'payments-all', 'deposits', 'activity'].forEach((k) => qc.invalidateQueries({ queryKey: [k, hostel!.id] }));
      onClose();
      void receipts.issue({ student, kind: 'settlement', lines: res.lines, amount: res.refund, balance: res.stillDue });
    },
    meta: { successMessage: t('settlement.done', { name: student.name }) },
  });

  const money = (key: 'unpaidRent' | 'electricity' | 'damages' | 'other', label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <MoneyInput value={v[key]} onChange={(n) => setV({ ...v, [key]: n })} />
    </Field>
  );

  return (
    <Modal open={open} onClose={onClose} title={t('settlement.title', { name: student.name })}>
      <div className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between mb-4">
        <span className="text-body-sm">{t('settlement.depositHeld')}</span>
        <span className="font-bold">{formatPKR(deposit)}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {money('unpaidRent', t('settlement.unpaidRent'), owedRent > 0 ? t('settlement.unpaidRentHint', { amount: formatPKR(owedRent) }) : undefined)}
        {money('electricity', t('settlement.electricity'))}
        {money('damages', t('settlement.damages'))}
        {money('other', t('settlement.other'))}
      </div>
      {v.other > 0 && (
        <Field label={t('settlement.otherNote')}>
          <input className={inputCls()} value={v.otherNote} onChange={(e) => setV({ ...v, otherNote: e.target.value })} />
        </Field>
      )}

      <div className="rounded-xl border border-border-subtle p-3 space-y-1.5 text-body-sm mb-4">
        <div className="flex justify-between"><span>{t('settlement.totalCharges')}</span><span className="font-semibold">{formatPKR(r.charges)}</span></div>
        <div className="flex justify-between"><span>{t('settlement.fromDeposit')}</span><span className="font-semibold">{formatPKR(r.fromDeposit)}</span></div>
        {r.stillDue > 0 ? (
          <div className="flex justify-between text-error font-bold pt-1"><span>{t('settlement.stillDue')}</span><span>{formatPKR(r.stillDue)}</span></div>
        ) : (
          <div className="flex justify-between text-success-green font-bold pt-1"><span>{t('settlement.giveBack')}</span><span>{formatPKR(r.refund)}</span></div>
        )}
      </div>

      <p className="text-xs text-on-surface-variant mb-3">{t('settlement.note')}</p>
      <button
        onClick={() => save.mutate()}
        disabled={save.isPending}
        className="w-full py-3.5 rounded-full bg-error text-on-error font-bold disabled:opacity-50"
      >
        {save.isPending ? t('common.saving') : t('settlement.confirm')}
      </button>
    </Modal>
  );
}
