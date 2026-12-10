import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '../components/ui/Skeleton';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { getAllRooms } from '../lib/rooms';
import { getAllStudents } from '../lib/tenants';
import { getAllPayments, refreshRentRowsDaily } from '../lib/payments';
import { getAllExpenses } from '../lib/expenses';
import { getRecentActivity } from '../lib/activity';
import { getAllGuests } from '../lib/guests';
import { formatPKR, formatDate, monthName, monthShort } from '../utils/format';
import { TimeFilter, Period, resolvePeriod, periodLabel, computeIncomeAndPending, getCurrentPeriod } from '../domain/period';

export default function Dashboard() {
  const { t } = useTranslation();
  // Built on every render so they follow the chosen language.
  const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
  const MONTH_SHORT = Array.from({ length: 12 }, (_, i) => monthShort(i + 1));
  const { hostel } = useAuth();
  const { ownerName, hostelName } = useOwnerProfile();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const hostelId = hostel!.id;
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [customMonth, setCustomMonth] = useState<Period | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());

  useEffect(() => {
    // Rent rows are made by the nightly database job; this is a once-a-day safety net.
    refreshRentRowsDaily(hostelId)
      .then((ran) => {
        if (ran) qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      })
      .catch(() => undefined); // dashboard still shows saved data if this fails (e.g. weak signal)
  }, [hostelId]);

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({
    queryKey: ['payments-all', hostelId],
    queryFn: () => getAllPayments(hostelId),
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
    { key: 'all', label: t('period.allTime') },
    { key: 'month', label: t('period.thisMonth') },
    { key: 'last', label: t('period.lastMonth') },
  ];

  const customBtnLabel = timeFilter === 'custom' && customMonth ? `${MONTH_SHORT[customMonth.month - 1]} ${customMonth.year}` : t('period.custom');

  const handleSelectMonth = (m: number) => {
    setCustomMonth({ month: m, year: pickerYear });
    setTimeFilter('custom');
    setShowMonthPicker(false);
  };

  const quickActions = [
    { label: t('dashboard.addExpense'), icon: 'receipt_long', bg: 'rgb(var(--c-tint-red))', color: 'rgb(var(--c-accent-red))', to: '/finance' },
    { label: t('dashboard.addTenant'), icon: 'person_add', bg: 'rgb(var(--c-tint-green))', color: 'rgb(var(--c-accent-green))', to: '/students' },
    { label: t('dashboard.addStaff'), icon: 'badge', bg: 'rgb(var(--c-tint-purple))', color: 'rgb(var(--c-accent-purple))', to: '/staff' },
    { label: t('dashboard.addRoom'), icon: 'add_home', bg: 'rgb(var(--c-tint-blue))', color: 'rgb(var(--c-accent-blue))', to: '/rooms' },
  ];

  return (
    <AppLayout title={t('nav.today')}>
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-md">
        <div>
          <h1 className="font-headline-md text-headline-md">
            {ownerName ? t('dashboard.greetingName', { name: ownerName }) : t('dashboard.greeting')}
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">{t('dashboard.subtitle', { hostel: hostelName || t('dashboard.yourHostel') })}</p>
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
          <p className="font-label-md text-label-md uppercase tracking-widest opacity-60">{t('dashboard.totalRevenue')}</p>
          <p className="font-currency-display text-[42px] leading-tight mt-1">{formatPKR(income)}</p>
          <p className="text-xs opacity-60 mt-1">{periodLabel(period, MONTH_NAMES, t('period.allTime'))}</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="bg-on-primary/10 border border-on-primary/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70 flex items-center gap-1">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>trending_up</span> {t('dashboard.income')}
              </p>
              <p className="font-semibold text-lg mt-0.5">{formatPKR(income)}</p>
              {guestIncome > 0 && <p className="text-[10px] opacity-60 mt-0.5">{t('dashboard.inclGuests', { amount: formatPKR(guestIncome) })}</p>}
            </div>
            <div className="bg-on-primary/10 border border-on-primary/5 rounded-xl p-3 backdrop-blur-sm">
              <p className="text-xs opacity-70 flex items-center gap-1">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>trending_down</span> {t('dashboard.expenses')}
              </p>
              <p className="font-semibold text-lg mt-0.5">{formatPKR(totalExpenses)}</p>
            </div>
          </div>
        </div>
        <div className="md:col-span-5 grid grid-cols-1 gap-card-gap">
          <div className="bg-surface-card rounded-xl p-md custom-shadow flex-1">
            <p className="font-label-md text-label-md text-on-surface-variant uppercase">{t('dashboard.netProfit')}</p>
            <p className={`font-currency-display text-headline-md mt-1 ${profit >= 0 ? 'text-success-green' : 'text-error-red'}`}>{formatPKR(profit)}</p>
          </div>
          <div className="bg-surface-card rounded-xl p-md custom-shadow flex-1">
            <p className="font-label-md text-label-md text-on-surface-variant uppercase">{t('dashboard.pendingRent')}</p>
            <p className={`font-currency-display text-headline-md mt-1 ${pendingAmount > 0 ? 'text-pending-amber' : 'text-success-green'}`}>{formatPKR(pendingAmount)}</p>
          </div>
        </div>
      </section>

      {/* Occupancy */}
      <section className="bg-surface-card rounded-2xl p-md custom-shadow flex items-center justify-between">
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase">{t('dashboard.occupancy')}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-currency-display text-[32px]">{occupancyPct}%</span>
            <span className="px-2.5 py-1 bg-surface-container rounded-full text-xs font-semibold text-on-surface-variant">
              {t('dashboard.bedsUsed', { used: activeStudentCount + activeGuestCount, total: totalBeds })}
            </span>
          </div>
        </div>
        <div className="relative w-16 h-16">
          <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
            <circle cx="18" cy="18" r="16" fill="none" stroke="rgb(var(--c-surface-container-highest))" strokeWidth="4" />
            <circle cx="18" cy="18" r="16" fill="none" stroke="rgb(var(--c-primary))" strokeWidth="4" strokeDasharray={`${occupancyPct}, 100`} strokeLinecap="round" />
          </svg>
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <h3 className="font-headline-sm text-headline-sm mb-3">{t('dashboard.quickActions')}</h3>
        <div className="grid grid-cols-2 gap-card-gap">
          {quickActions.map((a) => (
            <button
  key={a.label}
  onClick={() => navigate(a.to, { state: { openAdd: true } })}
  className="bg-surface-card rounded-2xl p-md custom-shadow flex flex-col items-start gap-3 text-start"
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
          <h3 className="font-headline-sm text-headline-sm">{t('dashboard.recentActivity')}</h3>
          <button onClick={() => navigate('/history')} className="text-body-sm font-semibold text-primary hover:underline">
            {t('common.viewAll')}
          </button>
        </div>
        {activityQ.isLoading && (
          <div className="space-y-3 py-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 !rounded-full" />
                <div className="flex-1 space-y-1.5"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-2.5 w-1/4" /></div>
              </div>
            ))}
          </div>
        )}
        {!activityQ.isLoading && (activityQ.data ?? []).length === 0 && (
          <p className="text-body-sm text-on-surface-variant py-3">{t('dashboard.noActivity')}</p>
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
                <p className="text-xs text-on-surface-variant truncate">{item.subtitle} · {formatDate(item.date)}</p>
              </div>
              {item.amount != null && <span className="font-semibold text-body-sm">{formatPKR(item.amount)}</span>}
            </li>
          ))}
        </ul>
      </section>

      {/* Month picker modal */}
      {showMonthPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4" onClick={() => setShowMonthPicker(false)}>
          <div className="bg-surface-card rounded-3xl p-lg w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <button onClick={() => setPickerYear((y) => Math.max(2020, y - 1))} aria-label={t('period.previousYear')} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>chevron_left</span>
              </button>
              <span className="font-headline-sm text-headline-sm">{pickerYear}</span>
              <button
                onClick={() => setPickerYear((y) => Math.min(getCurrentPeriod().year, y + 1))}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center"
              >
                <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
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
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
    </AppLayout>
  );
}