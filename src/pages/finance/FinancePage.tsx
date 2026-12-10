import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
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
import { formatPKR, monthName } from '../../utils/format';
import ExpenseFormModal, { type ExpenseInput } from './ExpenseFormModal';
import FinanceOverview from './FinanceOverview';
import { ExpenseList, IncomeList } from './FinanceLists';
import MonthPickerModal from './MonthPickerModal';

const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
type TabType = 'income' | 'expense';
type StatusFilter = 'all' | 'paid' | 'unpaid';

const TIME_FILTERS: { key: TimeFilter; label: string }[] = [
  { key: 'month', label: 'This Month' },
  { key: 'last', label: 'Last Month' },
  { key: 'all', label: 'All Time' },
];

const pill = (active: boolean) =>
  `px-4 py-2 rounded-full text-body-sm font-semibold shrink-0 border ${active ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant hover:bg-surface-container'}`;

const inPeriod = (date: string, period: Period | null) => {
  if (!period) return true;
  const d = new Date(date);
  return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
};

export default function FinancePage() {
  const { hostel } = useAuth();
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
  const periodText = periodLabel(period, MONTH_NAMES);
  const totals = computeFinanceTotals(students, payments, guests, period);

  const filteredStudents = totals.studentsInPeriod.filter((s) => {
    if (!period) return true; // lifetime view has no single paid/unpaid state per student
    const paid = totals.paymentOf(s.id)?.paid ?? false;
    return statusFilter === 'all' || (statusFilter === 'paid' ? paid : !paid);
  });
  const filteredGuests = statusFilter === 'unpaid' ? [] : totals.guestsInPeriod; // guests always pay upfront

  const expensesInPeriod = expenses.filter((e) => inPeriod(e.date, period));
  const filteredExpenses = expensesInPeriod.filter((e) => statusFilter === 'all' || (statusFilter === 'paid' ? e.paid : !e.paid));
  const totalExp = expensesInPeriod.reduce((s, e) => s + e.amount, 0);
  const paidExp = expensesInPeriod.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);

  const invalidateExpenses = () => qc.invalidateQueries({ queryKey: ['expenses', hostelId] });
  const createExpenseMut = useMutation({
    mutationFn: (e: ExpenseInput) => createExpense(hostelId, e),
    onSuccess: () => { invalidateExpenses(); setModalOpen(false); },
    meta: { successMessage: 'Expense saved' },
  });
  const deleteExpenseMut = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: invalidateExpenses,
    meta: { successMessage: 'Expense deleted' },
  });

  const handleDeleteExpense = async (e: Expense) => {
    const ok = await confirm({ title: 'Delete this expense?', message: `${e.category} · ${formatPKR(e.amount)}. This cannot be undone.`, danger: true });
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

  const customBtnLabel = timeFilter === 'custom' && customMonth ? `${MONTH_NAMES[customMonth.month - 1].slice(0, 3)} ${customMonth.year}` : 'Custom';

  return (
    <AppLayout
      title="Financials"
      actions={
        <>
          <span className="hidden sm:flex items-center gap-1.5 bg-surface-container rounded-full px-3 py-1.5 text-body-sm text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>event</span>
            {periodText}
          </span>
          <button onClick={() => setModalOpen(true)} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
            Record
          </button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-surface-container p-1 rounded-xl flex">
          {(['income', 'expense'] as TabType[]).map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); setStatusFilter('all'); }}
              className={`px-8 py-2 rounded-lg text-body-sm font-semibold transition-all ${tab === t ? 'bg-on-surface text-surface' : 'text-on-surface-variant hover:text-on-surface'}`}
            >
              {t === 'income' ? 'Income' : 'Expenses'}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {TIME_FILTERS.map((f) => (
            <button key={f.key} onClick={() => { setTimeFilter(f.key); setCustomMonth(null); }} className={pill(timeFilter === f.key)}>
              {f.label}
            </button>
          ))}
          <button onClick={() => setShowMonthPicker(true)} className={`${pill(timeFilter === 'custom')} flex items-center gap-1.5`}>
            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>calendar_month</span>
            {customBtnLabel}
          </button>
        </div>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-1 bg-on-surface h-5" />
          <h4 className="font-headline-sm text-headline-sm uppercase tracking-wide">
            {tab === 'income' ? `Monthly Rent — ${filteredStudents.length} student${filteredStudents.length !== 1 ? 's' : ''}` : 'Expenses'}
          </h4>
        </div>
        <div className="bg-surface-container rounded-full p-1 flex items-center gap-1">
          {(['all', 'paid', 'unpaid'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-4 py-1.5 rounded-full text-body-sm font-semibold capitalize ${statusFilter === s ? 'bg-on-surface text-surface' : 'text-on-surface-variant'}`}
            >
              {s}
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
