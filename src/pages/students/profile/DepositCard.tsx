import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../../components/ui/Modal';
import { Field, inputCls } from '../../../components/ui/Field';
import { MoneyInput } from '../../../components/ui/inputs';
import { useConfirm } from '../../../components/ui/ConfirmDialog';
import { useAuth } from '../../../contexts/AuthContext';
import { useReceipts } from '../../../hooks/useReceipts';
import { validateAmount } from '../../../domain/validation';
import { addDepositEntry, deleteDepositEntry } from '../../../lib/deposits';
import { formatDate, formatPKR } from '../../../utils/format';
import type { DepositEntry, Student } from '../../../types';

type Kind = DepositEntry['kind'];
const SIGN: Record<Kind, string> = { received: '+', deducted: '−', refunded: '−' };

// Security deposit for one tenant: how much is held and every entry.
export default function DepositCard({ student, entries, held }: { student: Student; entries: DepositEntry[]; held: number }) {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const receipts = useReceipts();
  const [kind, setKind] = useState<Kind | null>(null);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ['deposits', hostel!.id] });

  const add = useMutation({
    mutationFn: () => addDepositEntry(hostel!.id, student.id, kind!, amount, reason),
    onSuccess: () => {
      refresh();
      if (kind === 'received') {
        void receipts.issue({ student, kind: 'deposit', lines: [{ type: 'deposit', amount }], amount, balance: 0 });
      }
      setKind(null);
    },
    meta: { successMessage: t('deposit.saved') },
  });
  const remove = useMutation({ mutationFn: deleteDepositEntry, onSuccess: refresh, meta: { successMessage: t('deposit.removed') } });

  const open = (k: Kind) => { setKind(k); setAmount(0); setReason(''); setError(null); };
  const submit = () => {
    const e = validateAmount(amount, { label: t('common.amount') }) ?? (kind !== 'received' && amount > held ? t('deposit.moreThanHeld', { amount: formatPKR(held) }) : null);
    setError(e);
    if (!e) add.mutate();
  };

  const mine = entries.filter((e) => e.studentId === student.id).slice().reverse();

  return (
    <section className="bg-surface-card rounded-2xl p-md custom-shadow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-headline-sm text-headline-sm">{t('deposit.title')}</p>
          <p className="text-xs text-on-surface-variant">{t('deposit.held')}</p>
        </div>
        <p className="font-currency-display text-headline-md">{formatPKR(held)}</p>
      </div>

      {mine.length > 0 && (
        <ul className="mt-2 divide-y divide-border-subtle">
          {mine.map((e) => (
            <li key={e.id} className="py-2 flex items-center gap-2 text-body-sm">
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{t(`deposit.kinds.${e.kind}`)}</p>
                <p className="text-xs text-on-surface-variant truncate">
                  {[formatDate(e.entryDate), e.reason === 'checkout' ? t('deposit.atCheckout') : e.reason].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className={`font-semibold ${e.kind === 'received' ? 'text-success-green' : 'text-error'}`}>{SIGN[e.kind]} {formatPKR(e.amount)}</span>
              <button
                aria-label={t('common.delete')}
                className="p-1 rounded-full hover:bg-surface-container"
                onClick={async () => {
                  if (await confirm({ title: t('deposit.deleteTitle'), message: t('deposit.deleteMessage'), danger: true })) remove.mutate(e.id);
                }}
              >
                <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 16 }}>delete</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {student.active && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button onClick={() => open('received')} className="py-2.5 rounded-full bg-surface-container text-xs font-semibold">{t('deposit.addReceived')}</button>
          <button onClick={() => open('deducted')} disabled={held <= 0} className="py-2.5 rounded-full bg-surface-container text-xs font-semibold disabled:opacity-40">{t('deposit.deduct')}</button>
        </div>
      )}

      <Modal open={!!kind} onClose={() => setKind(null)} title={kind ? t(`deposit.formTitle.${kind}`) : ''}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('common.amount')} error={error}>
            <MoneyInput value={amount} error={error} onChange={setAmount} />
          </Field>
          <Field label={t('deposit.reason')}>
            <input className={inputCls()} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={kind === 'deducted' ? t('deposit.reasonPlaceholder') : ''} />
          </Field>
          <button type="submit" disabled={add.isPending} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-50 mt-2">
            {add.isPending ? t('common.saving') : t('common.save')}
          </button>
        </form>
      </Modal>
    </section>
  );
}
