import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { createExpense, deleteExpense, getAllExpenses } from '../../lib/expenses';
import { getAllGuests } from '../../lib/guests';
import { getAllPayments } from '../../lib/payments';
import { getAllStudents } from '../../lib/tenants';
import { computeFinanceTotals, periodLabel, resolvePeriod, type Period, type TimeFilter } from '../../domain/period';
import type { Expense } from '../../types';
import { formatPKR, monthName, monthShort } from '../../utils/format';
import { valueLabel } from '../../i18n/labels';
import ExpenseFormModal, { type ExpenseInput } from './ExpenseFormModal';
import FinanceOverview from './FinanceOverview';
import { ExpenseList, IncomeList } from './FinanceLists';
import MonthPickerModal from './MonthPickerModal';

type TabType = 'income' | 'expense';
type StatusFilter = 'all' | 'paid' | 'unpaid';

const TIME_FILTERS: { key: TimeFilter; label: string }[] = [
  { key: 'month', label: 'period.thisMonth' },
  { key: 'last', label: 'period.lastMonth' },
  { key: 'all', label: 'period.allTime' },
];

const pill = (active: boolean) =>
  `h-9 px-4 rounded-full text-body-sm font-semibold shrink-0 border ${active ? 'bg-on-surface text-surface border-on-surface' : 'bg-surface-card border-border-subtle text-on-surface-variant'}`;

const inPeriod = (date: string, period: Period | null) => {
  if (!period) return true;
  const d = new Date(date);
  return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
};

export default function FinancePage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();
  const location = useLocation();
  const [tab, setTab] = useState<TabType>('income');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('month');
  const [customMonth, setCustomMonth] = useState<Period | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const students = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) }).data ?? [];
  const payments = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) }).data ?? [];
  const expenses = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) }).data ?? [];
  const guests = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) }).data ?? [];

  const period = resolvePeriod(timeFilter, customMonth);
  const periodText = periodLabel(period, MONTH_NAMES, t('period.allTime'));
  const totals = computeFinanceTotals(students, payments, guests, period);

  const filteredStudents = totals.studentsInPeriod.filter((s) => {
    if (!period) return true; // lifetime view has no single paid/unpaid state per student
    const paid = totals.paymentOf(s.id)?.paid ?? false;
    return statusFilter === 'all' || (statusFilter === 'paid' ? paid : !paid);
  });
  const filteredGuests = statusFilter === 'unpaid' ? [] : totals.guestsInPeriod; // guests always pay upfront

  const expensesInPeriod = expenses.filter((e) => inPeriod(e.date, period));
  const filteredExpenses = expensesInPeriod.filter((e) => statusFilter === 'all' || (statusFilter === 'paid' ? e.paid : !e.paid));
  const statusCount = (f: StatusFilter) => {
    if (tab === 'expense') return expensesInPeriod.filter((e) => f === 'all' || (f === 'paid' ? e.paid : !e.paid)).length;
    const studs = totals.studentsInPeriod.filter((st) => {
      if (!period || f === 'all') return true;
      const paid = totals.paymentOf(st.id)?.paid ?? false;
      return f === 'paid' ? paid : !paid;
    }).length;
    return studs + (f === 'unpaid' ? 0 : totals.guestsInPeriod.length);
  };
  const totalExp = expensesInPeriod.reduce((s, e) => s + e.amount, 0);
  const paidExp = expensesInPeriod.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);

  const invalidateExpenses = () => qc.invalidateQueries({ queryKey: ['expenses', hostelId] });
  const createExpenseMut = useMutation({
    mutationFn: (e: ExpenseInput) => createExpense(hostelId, e),
    onSuccess: () => { invalidateExpenses(); setModalOpen(false); },
    meta: { successMessage: t('finance.expenseSaved') },
  });
  const deleteExpenseMut = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: invalidateExpenses,
    meta: { successMessage: t('finance.expenseDeleted') },
  });

  const handleDeleteExpense = async (e: Expense) => {
    const ok = await confirm({ title: t('finance.deleteExpenseTitle'), message: t('finance.deleteExpenseMessage', { what: `${valueLabel('expenseCategory', e.category)} · ${formatPKR(e.amount)}` }), danger: true });
    if (ok) deleteExpenseMut.mutate(e.id);
  };

  // Deep link from the quick-add menu: open "Add expense" straight away.
  useEffect(() => {
    if ((location.state as { openAdd?: boolean } | null)?.openAdd) {
      setTab('expense');
      setModalOpen(true);
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  const customBtnLabel = timeFilter === 'custom' && customMonth ? `${monthShort(customMonth.month)} ${customMonth.year}` : t('period.custom');

  return (
    <AppLayout
      title={t('nav.money')}
      actions={
        <>
          <span className="hidden sm:flex items-center gap-1.5 bg-surface-container rounded-full px-3 py-1.5 text-body-sm text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>event</span>
            {periodText}
          </span>
          <button onClick={() => setModalOpen(true)} className="hidden md:flex px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md items-center gap-2 whitespace-nowrap">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
            {t('finance.record')}
          </button>
        </>
      }
    >
      {/* Income / Expenses switch, then the period chips */}
      <div className="bg-surface-container rounded-full p-1 grid grid-cols-2 gap-1 max-w-md" role="tablist">
        {(['income', 'expense'] as TabType[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => { setTab(k); setStatusFilter('all'); }}
            className={`rounded-full py-2.5 text-body-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${tab === k ? 'bg-surface-card shadow-sm text-on-surface' : 'text-on-surface-variant'}`}
          >
            <span className={`material-symbols-outlined ${tab === k ? (k === 'income' ? 'text-success-green' : 'text-error') : ''}`} style={{ fontSize: 18 }}>
              {k === 'income' ? 'south_west' : 'north_east'}
            </span>
            {k === 'income' ? t('dashboard.income') : t('dashboard.expenses')}
          </button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-md px-md md:mx-0 md:px-0 -mt-2">
        {TIME_FILTERS.map((f) => (
          <button key={f.key} onClick={() => { setTimeFilter(f.key); setCustomMonth(null); }} className={pill(timeFilter === f.key)}>
            {t(f.label)}
          </button>
        ))}
        <button onClick={() => setShowMonthPicker(true)} className={`${pill(timeFilter === 'custom')} flex items-center gap-1.5`}>
          <span className="material-symbols-outlined" style={{ fontSize: 15 }}>calendar_month</span>
          {customBtnLabel}
        </button>
      </div>

      <FinanceOverview
        tab={tab}
        label={periodText}
        numbers={
          tab === 'income'
            ? { total: totals.totalInvoiced, done: totals.totalCollected, outstanding: totals.totalOutstanding }
            : { total: totalExp, done: paidExp, outstanding: totalExp - paidExp }
        }
        rent={{ collected: totals.rentCollected, invoiced: totals.rentTotal }}
        guests={{ total: totals.guestTotal, count: filteredGuests.length }}
      />

      {/* List title and All / Paid / Unpaid chips with counts */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-headline-sm text-headline-sm">
          {tab === 'income' ? t('finance.monthlyRentCount', { count: filteredStudents.length }) : t('dashboard.expenses')}
        </h4>
        <div className="flex gap-1.5">
          {(['all', 'paid', 'unpaid'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`h-8 ps-3 pe-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border ${statusFilter === s ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant'}`}
            >
              {t(`common.${s}`)}
              <span className={`min-w-[22px] h-[22px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${statusFilter === s ? 'bg-surface/20' : 'bg-surface-container'}`}>{statusCount(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {tab === 'income' ? (
        <IncomeList
          students={filteredStudents}
          guests={filteredGuests}
          period={period}
          periodText={periodText}
          hostelId={hostelId}
          paymentOf={totals.paymentOf}
          onChanged={() => qc.invalidateQueries({ queryKey: ['payments-all', hostelId] })}
        />
      ) : (
        <ExpenseList expenses={filteredExpenses} periodText={periodText} onDelete={handleDeleteExpense} />
      )}

      <button
        onClick={() => { setTab('expense'); setModalOpen(true); }}
        aria-label={t('dashboard.addExpense')}
        className="md:hidden fixed end-5 z-40 w-14 h-14 rounded-2xl bg-primary text-on-primary shadow-[0_10px_24px_-6px_rgb(0_0_0/0.45)] flex items-center justify-center active:scale-95 transition-transform"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 92px)' }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: 28 }}>add</span>
      </button>

      <ExpenseFormModal open={modalOpen} onClose={() => setModalOpen(false)} submitting={createExpenseMut.isPending} onSubmit={(e) => createExpenseMut.mutate(e)} />

      {showMonthPicker && (
        <MonthPickerModal
          selected={customMonth}
          onClose={() => setShowMonthPicker(false)}
          onSelect={(p) => { setCustomMonth(p); setTimeFilter('custom'); setShowMonthPicker(false); }}
        />
      )}
    </AppLayout>
  );
}
