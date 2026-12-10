import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { getAllRooms } from '../lib/rooms';
import { getAllStudents } from '../lib/tenants';
import { getAllPayments } from '../lib/payments';
import { getAllExpenses } from '../lib/expenses';
import { getRecentActivity } from '../lib/activity';
import { getAllGuests } from '../lib/guests';
import { ensureCurrentMonthPayments } from '../lib/payments';
import { formatPKR, formatDate, monthName } from '../utils/format';
import { TimeFilter, Period, resolvePeriod, periodLabel, computeIncomeAndPending, getCurrentPeriod } from '../domain/period';

const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));

export default function Dashboard() {
  const { hostel } = useAuth();
  const { ownerName, hostelName } = useOwnerProfile();
  const navigate = useNavigate();
  const hostelId = hostel!.id;
  const [syncing, setSyncing] = useState(true);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [customMonth, setCustomMonth] = useState<Period | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());

  useEffect(() => {
    ensureCurrentMonthPayments(hostelId)
      .catch(() => undefined) // dashboard still shows saved data if this fails (e.g. weak signal)
      .finally(() => setSyncing(false));
  }, [hostelId]);

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({
    queryKey: ['payments-all', hostelId, syncing],
    queryFn: () => getAllPayments(hostelId),
    enabled: !syncing,
  });
  const expensesQ = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) });
  const activityQ = useQuery({ queryKey: ['activity', hostelId], queryFn: () => getRecentActivity(hostelId, 6) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const rooms = roomsQ.data ?? [];
  const students = studentsQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const expenses = expensesQ.data ?? [];
  const guests = guestsQ.data ?? [];

  const period = resolvePeriod(timeFilter, customMonth);
  const { rentIncome, guestIncome, pendingAmount } = computeIncomeAndPending(students, payments, guests, period);
  const income = rentIncome + guestIncome;

  const inPeriod = (dateStr: string) => {
    if (!period) return true;
    const d = new Date(dateStr);
    return d.getMonth() + 1 === period.month && d.getFullYear() === period.year;
  };
  const totalExpenses = expenses.filter((e) => inPeriod(e.date)).reduce((s, e) => s + e.amount, 0);
  const profit = income - totalExpenses;

  const totalBeds = rooms.reduce((sum, r) => sum + r.beds, 0);
  const activeStudentCount = students.filter((s) => s.active).length;
  const activeGuestCount = guests.filter((g) => g.active).length;
  const occupancyPct = totalBeds > 0 ? Math.round(((activeStudentCount + activeGuestCount) / totalBeds) * 100) : 0;

  const timeFilters: { key: TimeFilter; label: string }[] = [
    { key: 'all', label: 'All Time' },
    { key: 'month', label: 'This Month' },
    { key: 'last', label: 'Last Month' },
  ];

  const customBtnLabel = timeFilter === 'custom' && customMonth ? `${MONTH_SHORT[customMonth.month - 1]} ${customMonth.year}` : 'Custom';

  const handleSelectMonth = (m: number) => {
    setCustomMonth({ month: m, year: pickerYear });
    setTimeFilter('custom');
    setShowMonthPicker(false);
  };

  const quickActions = [
    { label: 'Add Expense', icon: 'receipt_long', bg: '#fef2f2', color: '#ef4444', to: '/finance' },
    { label: 'Add Student', icon: 'person_add', bg: '#f0fdf4', color: '#22c55e', to: '/students' },
    { label: 'Add Staff', icon: 'badge', bg: '#faf5ff', color: '#a855f7', to: '/staff' },
    { label: 'Add Room', icon: 'add_home', bg: '#eff6ff', color: '#3b82f6', to: '/rooms' },
  ];

  return (
    <AppLayout title="Dashboard">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-md">
        <div>
          <h1 className="font-headline-md text-headline-md">
            Hey{ownerName ? `, ${ownerName}` : ''}!
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">Here's what's happening at {hostelName || 'your hostel'} today.</p>
        </div>
      </section>

      {/* Time filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="bg-surface-container rounded-full p-1 flex items-center gap-1">
          {timeFilters.map((f) => (
            <button
              key={f.key}
              onClick={() => { setTimeFilter(f.key); setCustomMonth(null); }}
              className={`px-5 py-2 rounded-full text-body-sm font-semibold shrink-0 transition-all ${timeFilter === f.key ? 'bg-on-surface text-surface' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowMonthPicker(true)}
          className={`px-5 py-2 rounded-full text-body-sm font-semibold shrink-0 flex items-center gap-1.5 border ${timeFilter === 'custom' ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant hover:bg-surface-container'}`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>calendar_month</span>
          {customBtnLabel}
        </button>
      </div>

      {/* Bento: Revenue (ink card) + Net Profit / Pending Rent */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-card-gap">
        <div className="md:col-span-7 bg-primary text-on-primary rounded-2xl p-md custom-shadow relative overflow-hidden">
          <p className="font-label-md text-label-md uppercase tracking-widest opacity-60">Total Revenue</p>
          <p className="font-currency-display text-[42px] leading-tight mt-1">{formatPKR(income)}</p>
          <p className="text-xs opacity-60 mt-1">{periodLabel(period, MONTH_NAMES)}</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70 flex items-center gap-1">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>trending_up</span> Income
              </p>
              <p className="font-semibold text-lg mt-0.5">{formatPKR(income)}</p>
              {guestIncome > 0 && <p className="text-[10px] opacity-60 mt-0.5">incl. {formatPKR(guestIncome)} guests</p>}
            </div>
            <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70 flex items-center gap-1">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>trending_down</span> Expenses
              </p>
              <p className="font-semibold text-lg mt-0.5">{formatPKR(totalExpenses)}</p>
            </div>
          </div>
        </div>
        <div className="md:col-span-5 grid grid-cols-1 gap-card-gap">
          <div className="bg-surface-card rounded-xl p-md custom-shadow flex-1">
            <p className="font-label-md text-label-md text-on-surface-variant uppercase">Net Profit</p>
            <p className={`font-currency-display text-headline-md mt-1 ${profit >= 0 ? 'text-success-green' : 'text-error-red'}`}>{formatPKR(profit)}</p>
          </div>
          <div className="bg-surface-card rounded-xl p-md custom-shadow flex-1">
            <p className="font-label-md text-label-md text-on-surface-variant uppercase">Pending Rent</p>
            <p className={`font-currency-display text-headline-md mt-1 ${pendingAmount > 0 ? 'text-pending-amber' : 'text-success-green'}`}>{formatPKR(pendingAmount)}</p>
          </div>
        </div>
      </section>

      {/* Occupancy */}
      <section className="bg-surface-card rounded-2xl p-md custom-shadow flex items-center justify-between">
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase">Occupancy</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-currency-display text-[32px]">{occupancyPct}%</span>
            <span className="px-2.5 py-1 bg-surface-container rounded-full text-xs font-semibold text-on-surface-variant">
              {activeStudentCount + activeGuestCount}/{totalBeds} beds
            </span>
          </div>
        </div>
        <div className="relative w-16 h-16">
          <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
            <circle cx="18" cy="18" r="16" fill="none" stroke="#EFEDED" strokeWidth="4" />
            <circle cx="18" cy="18" r="16" fill="none" stroke="#1c1c1c" strokeWidth="4" strokeDasharray={`${occupancyPct}, 100`} strokeLinecap="round" />
          </svg>
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <h3 className="font-headline-sm text-headline-sm mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 gap-card-gap">
          {quickActions.map((a) => (
            <button
  key={a.label}
  onClick={() => navigate(a.to, { state: { openAdd: true } })}
  className="bg-surface-card rounded-2xl p-md custom-shadow flex flex-col items-start gap-3 text-left"
>
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: a.bg }}>
                <span className="material-symbols-outlined" style={{ color: a.color, fontSize: 20 }}>{a.icon}</span>
              </div>
              <span className="text-body-sm font-semibold">{a.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="bg-surface-card rounded-2xl p-md custom-shadow">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-headline-sm text-headline-sm">Recent Activity</h3>
          <button onClick={() => navigate('/history')} className="text-body-sm font-semibold text-primary hover:underline">
            View All
          </button>
        </div>
        {activityQ.isLoading && <p className="text-body-sm text-on-surface-variant py-3">Loading…</p>}
        {!activityQ.isLoading && (activityQ.data ?? []).length === 0 && (
          <p className="text-body-sm text-on-surface-variant py-3">Nothing yet — activity will show up here as you use the app.</p>
        )}
        <ul className="divide-y divide-border-subtle">
          {(activityQ.data ?? []).map((item) => (
            <li key={item.id} className="py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: item.iconBg }}>
                <span className="material-symbols-outlined" style={{ color: item.iconColor, fontSize: 18 }}>
                  {item.icon}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-sm text-body-sm font-medium truncate">{item.title}</p>
                <p className="text-xs text-on-surface-variant truncate">{formatDate(item.date)}</p>
              </div>
              {item.amount != null && <span className="font-semibold text-body-sm">{formatPKR(item.amount)}</span>}
            </li>
          ))}
        </ul>
      </section>

      {/* Month picker modal */}
      {showMonthPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowMonthPicker(false)}>
          <div className="bg-surface-card rounded-3xl p-lg w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <button onClick={() => setPickerYear((y) => Math.max(2020, y - 1))} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chevron_left</span>
              </button>
              <span className="font-headline-sm text-headline-sm">{pickerYear}</span>
              <button
                onClick={() => setPickerYear((y) => Math.min(getCurrentPeriod().year, y + 1))}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center"
              >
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