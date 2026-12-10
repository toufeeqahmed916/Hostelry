import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/ui/EmptyState';
import { valueLabel } from '../../i18n/labels';
import type { Period } from '../../domain/period';
import type { Expense, Guest, Payment, Student } from '../../types';
import { formatDate, formatPKR, getInitials } from '../../utils/format';
import RentRow from './RentRow';
import { categoryLook } from './categoryLook';

const card = 'bg-surface-card rounded-3xl custom-shadow divide-y divide-border-subtle overflow-hidden';

export function IncomeList({
  students, guests, period, periodText, hostelId, paymentOf, onChanged,
}: {
  students: Student[];
  guests: Guest[];
  period: Period | null;
  periodText: string;
  hostelId: string;
  paymentOf: (studentId: string) => Payment | undefined;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  if (students.length === 0 && guests.length === 0) {
    return <EmptyState icon="payments" title={t('finance.noIncomeTitle')} message={t('finance.noIncome', { period: periodText })} />;
  }
  return (
    <div className="space-y-md">
      {students.length > 0 && (
        <div className={card}>
          {students.map((s) => (
            <RentRow key={s.id} student={s} payment={paymentOf(s.id)} period={period} hostelId={hostelId} onChanged={onChanged} />
          ))}
        </div>
      )}

      {guests.length > 0 && (
        <section>
          <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2 ms-1">{t('finance.guestStaysHeader', { count: guests.length })}</p>
          <div className={card}>
            {guests.map((g) => (
              <div key={g.id} className="flex items-center gap-3 px-md py-3">
                <span className="w-10 h-10 rounded-xl bg-tint-blue text-accent-blue flex items-center justify-center font-bold text-sm shrink-0">{getInitials(g.name)}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-bold truncate">{g.name}</p>
                  <p className="text-xs text-on-surface-variant truncate">{[t('finance.dayStay', { count: g.days }), formatDate(g.checkInDate), g.roomName, g.bed].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-end shrink-0">
                  <p className="font-bold text-body-sm">{formatPKR(g.totalAmount)}</p>
                  <p className={`text-[11px] font-semibold ${g.active ? 'text-success-green' : 'text-on-surface-variant'}`}>{g.active ? t('common.paid') : t('finance.checkedOut')}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ExpenseList({ expenses, periodText, onDelete }: { expenses: Expense[]; periodText: string; onDelete: (e: Expense) => void }) {
  const { t } = useTranslation();
  if (expenses.length === 0) {
    return <EmptyState icon="receipt_long" title={t('finance.noExpensesTitle')} message={t('finance.noExpenses', { period: periodText })} />;
  }
  return (
    <div className={card}>
      {expenses.map((e) => {
        const look = categoryLook(e.category);
        return (
          <div key={e.id} className="flex items-center gap-3 px-md py-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${look.tone}`}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{look.icon}</span>
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-body-sm font-bold truncate">{valueLabel('expenseCategory', e.category)}</p>
              <p className="text-xs text-on-surface-variant truncate">{[e.description, formatDate(e.date)].filter(Boolean).join(' · ')}</p>
            </div>
            <span className="font-bold text-body-sm text-error shrink-0">-{formatPKR(e.amount)}</span>
            <button onClick={() => onDelete(e)} aria-label={t('finance.deleteExpenseTitle')} className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 18 }}>delete</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
