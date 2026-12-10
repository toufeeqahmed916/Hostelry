import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../i18n/labels';
import Modal from '../../components/ui/Modal';
import { Field, inputClass, inputCls } from '../../components/ui/Field';
import { MoneyInput } from '../../components/ui/inputs';
import { collectErrors, todayISO, validateAmount, validatePastDate } from '../../domain/validation';
import type { Expense } from '../../types';
import { categoryLook } from './categoryLook';

export const EXPENSE_CATEGORIES = ['Building Rent', 'Electricity', 'Water', 'Gas', 'Staff Salary', 'Repair', 'Internet', 'Other'];

export type ExpenseInput = Omit<Expense, 'id' | 'hostelId' | 'createdAt'>;
const emptyExpense = (): ExpenseInput => ({ category: 'Building Rent', amount: 0, description: '', date: todayISO(), paid: true });

export default function ExpenseFormModal({
  open, onClose, submitting, onSubmit,
}: {
  open: boolean; onClose: () => void; submitting: boolean; onSubmit: (e: ExpenseInput) => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ExpenseInput>(emptyExpense());
  const [errors, setErrors] = useState<Partial<Record<'amount' | 'date', string>>>({});

  useEffect(() => {
    if (open) {
      setForm(emptyExpense());
      setErrors({});
    }
  }, [open]);

  const submit = () => {
    const errs = collectErrors({
      amount: validateAmount(form.amount, { label: t('common.amount') }),
      date: validatePastDate(form.date, { label: t('common.date') }),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) onSubmit({ ...form, description: form.description?.trim() || undefined });
  };

  return (
    <Modal open={open} onClose={onClose} title={t('dashboard.addExpense')}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="mb-3">
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('finance.category')}</label>
          <div className="grid grid-cols-4 gap-2">
            {EXPENSE_CATEGORIES.map((c) => {
              const on = form.category === c;
              const look = categoryLook(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, category: c })}
                  className={`rounded-2xl py-2.5 px-1 flex flex-col items-center gap-1 border-2 transition-colors ${on ? 'border-on-surface bg-surface-container' : 'border-transparent'}`}
                >
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${look.tone}`}>
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{look.icon}</span>
                  </span>
                  <span className="text-[10px] font-semibold leading-tight text-center line-clamp-2">{valueLabel('expenseCategory', c)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <Field label={t('finance.amountRs')} error={errors.amount}>
          <MoneyInput value={form.amount} error={errors.amount} onChange={(amount) => setForm({ ...form, amount })} />
        </Field>
        <Field label={t('common.date')} error={errors.date}>
          <input type="date" max={todayISO()} className={inputCls(errors.date)} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
        <Field label={t('finance.descriptionOptional')}>
          <textarea className={inputClass} rows={2} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <button type="submit" disabled={submitting} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50">
          {submitting ? t('common.saving') : t('common.save')}
        </button>
      </form>
    </Modal>
  );
}
