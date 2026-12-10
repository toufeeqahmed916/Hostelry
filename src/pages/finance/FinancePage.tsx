import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputClass } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { createExpense, deleteExpense, getAllExpenses, getAllGuests, getAllPayments, getAllStudents, recordPartialPayment } from '../../lib/db';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { Payment, Student } from '../../types';
import { formatPKR, formatDate, monthName, getInitials as initials } from '../../utils/format';
import { buildWhatsAppLink, rentReminderMessage } from '../../utils/whatsapp';
import { TimeFilter, Period, resolvePeriod, periodLabel, computeFinanceTotals, getCurrentPeriod } from '../../utils/period';
import { useLocation } from 'react-router-dom';

const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));
const EXPENSE_CATEGORIES = ['Building Rent', 'Electricity', 'Water', 'Gas', 'Staff Salary', 'Repair', 'Internet', 'Other'];

type TabType = 'income' | 'expense';
type StatusFilter = 'all' | 'paid' | 'unpaid';

const emptyExpense = { category: 'Building Rent', amount: 0, description: '', date: new Date().toISOString().slice(0, 10), paid: true };

export default function FinancePage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabType>('income');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('month');
  const [customMonth, setCustomMonth] = useState<Period | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyExpense);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const expensesQ = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const students = studentsQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const expenses = expensesQ.data ?? [];
  const guests = guestsQ.data ?? [];

  const period = resolvePeriod(timeFilter, customMonth);
  const totals = computeFinanceTotals(students, payments, guests, period);

  const filteredStudents = totals.studentsInPeriod.filter((s) => {
    if (!period) return true; // lifetime view has no single paid/unpaid state per student
    const paid = totals.paymentOf(s.id)?.paid ?? false;
    if (statusFilter === 'paid') return paid;
    if (statusFilter === 'unpaid') return !paid;
    return true;
  });
  const filteredGuests = totals.guestsInPeriod.filter(() => statusFilter !== 'unpaid'); // guests always paid upfront

  const expensesInPeriod = expenses.filter((e) => {
    if (!period) return true;
    const d = new Date(e.date);
    return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
  });
  const filteredExpenses = expensesInPeriod.filter((e) => {
    if (statusFilter === 'paid') return e.paid;
    if (statusFilter === 'unpaid') return !e.paid;
    return true;
  });
  const totalExp = expensesInPeriod.reduce((s, e) => s + e.amount, 0);
  const paidExp = expensesInPeriod.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);
  const unpaidExp = totalExp - paidExp;

  const createExpenseMut = useMutation({
    mutationFn: () => createExpense(hostelId, form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['expenses', hostelId] }); setModalOpen(false); setForm(emptyExpense); },
  });
  const deleteExpenseMut = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses', hostelId] }),
  });

  const timeFilters: { key: TimeFilter; label: string }[] = [
    { key: 'month', label: 'This Month' },
    { key: 'last', label: 'Last Month' },
    { key: 'all', label: 'All Time' },
  ];
  const customBtnLabel = timeFilter === 'custom' && customMonth ? `${MONTH_SHORT[customMonth.month - 1]} ${customMonth.year}` : 'Custom';
  const handleSelectMonth = (m: number) => { setCustomMonth({ month: m, year: pickerYear }); setTimeFilter('custom'); setShowMonthPicker(false); };

  const location = useLocation();

useEffect(() => {
  if ((location.state as any)?.openAdd) {
    setTab('expense');
    setModalOpen(true);
    window.history.replaceState({}, '');
  }
}, [location.state]);

  return (
    <AppLayout
      title="Financials"
      actions={
        <>
          <span className="hidden sm:flex items-center gap-1.5 bg-surface-container rounded-full px-3 py-1.5 text-body-sm text-on-surface-variant">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>event</span>
            {periodLabel(period, MONTH_NAMES)}
          </span>
          <button onClick={() => setModalOpen(true)} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
            Record
          </button>
        </>
      }
    >
      {/* Income / Expense tabs + time filters, same row */}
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
          {timeFilters.map((f) => (
            <button
              key={f.key}
              onClick={() => { setTimeFilter(f.key); setCustomMonth(null); }}
              className={`px-4 py-2 rounded-full text-body-sm font-semibold shrink-0 border ${timeFilter === f.key ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant hover:bg-surface-container'}`}
            >
              {f.label}
            </button>
          ))}
          <button
            onClick={() => setShowMonthPicker(true)}
            className={`px-4 py-2 rounded-full text-body-sm font-semibold shrink-0 flex items-center gap-1.5 border ${timeFilter === 'custom' ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant hover:bg-surface-container'}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 15 }}>calendar_month</span>
            {customBtnLabel}
          </button>
        </div>
      </div>

      {/* Bento: Overview (ink card) + Rent/Guest income cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-card-gap">
        <div className="lg:col-span-7 bg-primary text-on-primary rounded-2xl p-md custom-shadow relative overflow-hidden">
          <p className="text-xs opacity-60 tracking-wide">{(tab === 'income' ? 'INCOME OVERVIEW' : 'EXPENSE OVERVIEW')} · {periodLabel(period, MONTH_NAMES).toUpperCase()}</p>
          <p className="text-xs opacity-70 mt-2">{tab === 'income' ? 'Total Invoiced' : 'Total Expenses'}</p>
          <p className="font-currency-display text-[32px] font-bold mt-0.5">{formatPKR(tab === 'income' ? totals.totalInvoiced : totalExp)}</p>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70">{tab === 'income' ? 'Collected' : 'Paid'}</p>
              <p className="font-semibold text-success-green mt-0.5">{formatPKR(tab === 'income' ? totals.totalCollected : paidExp)}</p>
            </div>
            <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70">Outstanding</p>
              <p className="font-semibold text-error-red mt-0.5">{formatPKR(tab === 'income' ? totals.totalOutstanding : unpaidExp)}</p>
            </div>
          </div>
        </div>

        {tab === 'income' && (totals.rentTotal > 0 || totals.guestTotal > 0) ? (
          <div className="lg:col-span-5 grid grid-cols-1 gap-card-gap">
            <div className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-4 hover:border-primary/30 transition-colors cursor-default">
              <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>apartment</span>
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-primary" /> RENT INCOME
                </span>
                <p className="text-xl font-bold mt-0.5">{formatPKR(totals.rentCollected)}</p>
                <p className="text-xs text-on-surface-variant">of {formatPKR(totals.rentTotal)} invoiced from students</p>
              </div>
            </div>
            <div className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-4 hover:border-primary/30 transition-colors cursor-default">
              <div className="w-11 h-11 rounded-full bg-secondary-container flex items-center justify-center text-secondary shrink-0">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>person_pin</span>
              </div>
              <div className="flex-1 min-w-0">
                <span className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#0891b2' }} /> GUEST INCOME
                </span>
                <p className="text-xl font-bold mt-0.5">{formatPKR(totals.guestTotal)}</p>
                <p className="text-xs text-on-surface-variant">{filteredGuests.length} stay{filteredGuests.length !== 1 ? 's' : ''} · paid upfront</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-5" />
        )}
      </div>

      {/* Records header + status filter, same row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-1 bg-on-surface h-5" />
          {tab === 'income' ? (
            <h4 className="font-headline-sm text-headline-sm uppercase tracking-wide">
              Monthly Rent — {filteredStudents.length} student{filteredStudents.length !== 1 ? 's' : ''}
            </h4>
          ) : (
            <h4 className="font-headline-sm text-headline-sm uppercase tracking-wide">Expenses</h4>
          )}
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

      {tab === 'income' && (
        <div className="space-y-3">
          {filteredStudents.map((s) => (
            <RentRow key={s.id} student={s} payment={totals.paymentOf(s.id)} period={period} hostelId={hostelId} onChanged={() => qc.invalidateQueries({ queryKey: ['payments-all', hostelId] })} />
          ))}

          {filteredGuests.length > 0 && <SectionHeader color="#0891b2" label={`GUEST STAYS — ${filteredGuests.length} GUEST${filteredGuests.length !== 1 ? 'S' : ''}`} />}
          {filteredGuests.map((g) => (
            <div key={g.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0" style={{ backgroundColor: '#0891b2' }}>{initials(g.name)}</div>
              <div className="flex-1 min-w-0">
                <p className="font-body-sm text-body-sm font-bold truncate">{g.name}</p>
                <p className="text-xs text-on-surface-variant truncate">{g.days} day stay · {formatDate(g.checkInDate)} · {g.roomName ?? '–'} · {g.bed}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-body-sm">{formatPKR(g.totalAmount)}</span>
                {g.active ? <Badge tone="success">Paid</Badge> : <Badge tone="neutral">Checked out</Badge>}
              </div>
            </div>
          ))}

          {filteredStudents.length === 0 && filteredGuests.length === 0 && (
            <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
              <p className="text-body-sm text-on-surface-variant">No income records for {periodLabel(period, MONTH_NAMES)}.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'expense' && (
        <div className="space-y-3">
          {filteredExpenses.map((e) => (
            <div key={e.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>receipt_long</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-sm text-body-sm font-bold truncate">{e.category}</p>
                <p className="text-xs text-on-surface-variant truncate">{e.description || '—'} · {formatDate(e.date)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-body-sm text-error-red">-{formatPKR(e.amount)}</span>
                <button onClick={() => { if (window.confirm('Delete this expense?')) deleteExpenseMut.mutate(e.id); }} className="p-1.5 rounded-full hover:bg-surface-container">
                  <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>delete</span>
                </button>
              </div>
            </div>
          ))}
          {filteredExpenses.length === 0 && (
            <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
              <p className="text-body-sm text-on-surface-variant">No expenses recorded for {periodLabel(period, MONTH_NAMES)}.</p>
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add expense">
        <form onSubmit={(e) => { e.preventDefault(); createExpenseMut.mutate(); }}>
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
          <Field label="Amount (PKR)">
            <input required type="number" min={0} className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          </Field>
          <Field label="Date">
            <input required type="date" className={inputClass} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Description (optional)">
            <textarea className={inputClass} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <button type="submit" disabled={createExpenseMut.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md">
            Save
          </button>
        </form>
      </Modal>

      {/* Month picker modal */}
      {showMonthPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowMonthPicker(false)}>
          <div className="bg-surface-card rounded-3xl p-lg w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <button onClick={() => setPickerYear((y) => Math.max(2020, y - 1))} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
              </button>
              <span className="font-headline-sm text-headline-sm">{pickerYear}</span>
              <button onClick={() => setPickerYear((y) => Math.min(getCurrentPeriod().year, y + 1))} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_right</span>
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {MONTH_SHORT.map((m, i) => {
                const isSelected = customMonth?.month === i + 1 && customMonth?.year === pickerYear;
                const isFuture = pickerYear === getCurrentPeriod().year && i + 1 > getCurrentPeriod().month;
                return (
                  <button
                    key={m}
                    disabled={isFuture}
                    onClick={() => handleSelectMonth(i + 1)}
                    className={`py-2.5 rounded-lg text-body-sm font-semibold ${isSelected ? 'bg-primary text-on-primary' : isFuture ? 'bg-surface-container-low text-outline-variant' : 'bg-surface-container text-on-surface'}`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setShowMonthPicker(false)} className="w-full mt-4 py-3 bg-surface-container rounded-full font-label-md text-label-md">
              Cancel
            </button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

function RentRow({
  student, payment, period, hostelId, onChanged,
}: {
  student: Student; payment: Payment | undefined; period: Period | null; hostelId: string; onChanged: () => void;
}) {
  const [payModalOpen, setPayModalOpen] = useState(false);
  const paid = period ? !!payment?.paid : undefined; // undefined in lifetime view
  const amount = payment?.amount ?? student.rent;
  const remaining = payment ? payment.amount - payment.paidAmount : amount;
  const isPartiallyPaid = !!payment && !payment.paid && payment.paidAmount > 0;
  const reminderLink = period && !paid ? buildWhatsAppLink(student.phone, rentReminderMessage(student.name, remaining, monthName(period.month), period.year)) : null;

  const payMut = useMutation({
    mutationFn: (vars: { collected: number; promiseDate: string | null }) =>
      recordPartialPayment(hostelId, student.id, period!.month, period!.year, payment!.amount, vars.collected, new Date().toISOString().slice(0, 10), vars.promiseDate),
    onSuccess: () => { onChanged(); setPayModalOpen(false); },
  });

  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-sm shrink-0">{initials(student.name)}</div>
      <div className="flex-1 min-w-0">
        <p className="font-body-sm text-body-sm font-bold truncate">{student.name}</p>
        <p className="text-xs text-on-surface-variant truncate">
          {student.roomName ?? '–'} · {paid === undefined ? 'Lifetime total' : paid && payment?.paidDate ? `Paid ${formatDate(payment.paidDate)}` : isPartiallyPaid ? `${formatPKR(payment!.paidAmount)} collected so far` : 'Not paid yet'}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-bold text-body-sm">{formatPKR(amount)}</span>
        {paid !== undefined && <Badge tone={paid ? 'success' : isPartiallyPaid ? 'amber' : 'error'}>{paid ? 'Paid' : isPartiallyPaid ? 'Partial' : 'Unpaid'}</Badge>}
        {period && payment && !payment.paid && (
          <>
            <button onClick={() => setPayModalOpen(true)} className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              {isPartiallyPaid ? 'Collect rest' : 'Mark paid'}
            </button>
            {reminderLink && (
              <a href={reminderLink} target="_blank" rel="noreferrer" title="Send WhatsApp reminder" className="p-1.5 rounded-full bg-success-green/10">
                <span className="material-symbols-outlined text-success-green" style={{ fontSize: 18 }}>chat</span>
              </a>
            )}
          </>
        )}
      </div>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={remaining}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(collected, promiseDate) => payMut.mutate({ collected: payment.paidAmount + collected, promiseDate })}
        />
      )}
    </div>
  );
}

function SectionHeader({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2 mt-2">
      <span className="w-1 h-4 rounded" style={{ backgroundColor: color }} />
      <span className="text-xs font-bold text-on-surface-variant tracking-wide">{label}</span>
    </div>
  );
}
