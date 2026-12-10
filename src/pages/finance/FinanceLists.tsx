import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/Field';
import EmptyState from '../../components/ui/EmptyState';
import { valueLabel } from '../../i18n/labels';
import type { Period } from '../../domain/period';
import type { Expense, Guest, Payment, Student } from '../../types';
import { formatDate, formatPKR, getInitials } from '../../utils/format';
import RentRow from './RentRow';

const GUEST_COLOR = 'rgb(var(--c-accent-cyan))';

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
  return (
    <div className="space-y-3">
      {students.map((s) => (
        <RentRow key={s.id} student={s} payment={paymentOf(s.id)} period={period} hostelId={hostelId} onChanged={onChanged} />
      ))}

      {guests.length > 0 && (
        <div className="flex items-center gap-2 mt-2">
          <span className="w-1 h-4 rounded" style={{ backgroundColor: GUEST_COLOR }} />
          <span className="text-xs font-bold text-on-surface-variant tracking-wide">
            {t('finance.guestStaysHeader', { count: guests.length })}
          </span>
        </div>
      )}
      {guests.map((g) => (
        <div key={g.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-on-primary shrink-0" style={{ backgroundColor: GUEST_COLOR }}>
            {getInitials(g.name)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-body-sm text-body-sm font-bold truncate">{g.name}</p>
            <p className="text-xs text-on-surface-variant truncate">{[t('finance.dayStay', { count: g.days }), formatDate(g.checkInDate), g.roomName, g.bed].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-bold text-body-sm">{formatPKR(g.totalAmount)}</span>
            {g.active ? <Badge tone="success">{t('common.paid')}</Badge> : <Badge tone="neutral">{t('finance.checkedOut')}</Badge>}
          </div>
        </div>
      ))}

      {students.length === 0 && guests.length === 0 && (
        <EmptyState icon="payments" title={t('finance.noIncomeTitle')} message={t('finance.noIncome', { period: periodText })} />
      )}
    </div>
  );
}

export function ExpenseList({ expenses, periodText, onDelete }: { expenses: Expense[]; periodText: string; onDelete: (e: Expense) => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      {expenses.map((e) => (
        <div key={e.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-error-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>receipt_long</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-body-sm text-body-sm font-bold truncate">{valueLabel('expenseCategory', e.category)}</p>
            <p className="text-xs text-on-surface-variant truncate">{[e.description, formatDate(e.date)].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-bold text-body-sm text-error-red">-{formatPKR(e.amount)}</span>
            <button onClick={() => onDelete(e)} aria-label={t('finance.deleteExpenseTitle')} className="p-1.5 rounded-full hover:bg-surface-container">
              <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>delete</span>
            </button>
          </div>
        </div>
      ))}
      {expenses.length === 0 && (
        <EmptyState icon="receipt_long" title={t('finance.noExpensesTitle')} message={t('finance.noExpenses', { period: periodText })} />
      )}
    </div>
  );
}
