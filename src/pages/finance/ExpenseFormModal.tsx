import { useEffect, useState } from 'react';
import Modal from '../../components/ui/Modal';
import { Field, inputClass, inputCls } from '../../components/ui/Field';
import { MoneyInput } from '../../components/ui/inputs';
import { collectErrors, todayISO, validateAmount, validatePastDate } from '../../domain/validation';
import type { Expense } from '../../types';

export const EXPENSE_CATEGORIES = ['Building Rent', 'Electricity', 'Water', 'Gas', 'Staff Salary', 'Repair', 'Internet', 'Other'];

export type ExpenseInput = Omit<Expense, 'id' | 'hostelId' | 'createdAt'>;
const emptyExpense = (): ExpenseInput => ({ category: 'Building Rent', amount: 0, description: '', date: todayISO(), paid: true });

export default function ExpenseFormModal({
  open, onClose, submitting, onSubmit,
}: {
  open: boolean; onClose: () => void; submitting: boolean; onSubmit: (e: ExpenseInput) => void;
}) {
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
      amount: validateAmount(form.amount, { label: 'Amount' }),
      date: validatePastDate(form.date, { label: 'Date' }),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) onSubmit({ ...form, description: form.description?.trim() || undefined });
  };

  return (
    <Modal open={open} onClose={onClose} title="Add expense">
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="mb-3">
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Category</label>
          <div className="flex flex-wrap gap-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setForm({ ...form, category: c })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${form.category === c ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <Field label="Amount (Rs)" error={errors.amount}>
          <MoneyInput value={form.amount} error={errors.amount} onChange={(amount) => setForm({ ...form, amount })} />
        </Field>
        <Field label="Date" error={errors.date}>
          <input type="date" max={todayISO()} className={inputCls(errors.date)} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        </Field>
        <Field label="Description (optional)">
          <textarea className={inputClass} rows={2} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <button type="submit" disabled={submitting} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50">
          {submitting ? 'Saving…' : 'Save'}
        </button>
      </form>
    </Modal>
  );
}
