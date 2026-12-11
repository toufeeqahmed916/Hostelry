import { createPortal } from 'react-dom';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { getAllExpenses } from '../../lib/expenses';
import { getRecentActivity } from '../../lib/activity';
import { getAllGuests } from '../../lib/guests';
import { formatPKR, formatDate, monthName, monthShort } from '../../utils/format';
import { TimeFilter, Period, resolvePeriod, periodLabel, computeIncomeAndPending, getCurrentPeriod } from '../../domain/period';

// Money for any period (income, expenses, profit) and the latest activity.
// Beds used and quick actions live in the top of the Dashboard.
export default function Overview() {
  const { t } = useTranslation();
  // Built on every render so they follow the chosen language.
  const MONTH_NAMES = Array.from({ length: 12 }, (_, i) => monthName(i + 1));
  const MONTH_SHORT = Array.from({ length: 12 }, (_, i) => monthShort(i + 1));
  const { hostel } = useAuth();
  const navigate = useNavigate();
  const hostelId = hostel!.id;
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [customMonth, setCustomMonth] = useState<Period | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(new Date().getFullYear());

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({
    queryKey: ['payments-all', hostelId],
    queryFn: () => getAllPayments(hostelId),
  });
  const expensesQ = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) });
  const activityQ = useQuery({ queryKey: ['activity', hostelId], queryFn: () => getRecentActivity(hostelId, 6) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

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

  const money = [
    { label: t('dashboard.income'), value: income, icon: 'trending_up', cls: 'text-success-green' },
    { label: t('dashboard.expenses'), value: totalExpenses, icon: 'trending_down', cls: 'text-error' },
    { label: t('dashboard.netProfit'), value: profit, icon: 'savings', cls: profit >= 0 ? 'text-on-surface' : 'text-error' },
  ];

  return (
    <>
      {/* Money for any period: chips on top, three numbers in one card */}
      <section className="bg-surface-card rounded-3xl p-md custom-shadow">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-headline-sm text-headline-sm">{t('dashboard.money')}</h3>
          <button
            onClick={() => setShowMonthPicker(true)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 ${timeFilter === 'custom' ? 'bg-on-surface text-surface' : 'bg-surface-container text-on-surface-variant'}`}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>calendar_month</span>
            {customBtnLabel}
          </button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {timeFilters.map((f) => (
            <button
              key={f.key}
              onClick={() => { setTimeFilter(f.key); setCustomMonth(null); }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition-colors ${timeFilter === f.key ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle text-on-surface-variant'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-on-surface-variant mt-3">{periodLabel(period, MONTH_NAMES, t('period.allTime'))}</p>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {money.map((m) => (
            <div key={m.icon} className="rounded-2xl bg-surface-container-low px-2.5 py-3 min-w-0">
              <span className={`material-symbols-outlined ${m.cls}`} style={{ fontSize: 18 }}>{m.icon}</span>
              <p className={`font-bold text-[12px] min-[400px]:text-body-sm truncate mt-0.5 ${m.cls}`}>{formatPKR(m.value)}</p>
              <p className="text-[11px] text-on-surface-variant truncate">{m.label}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 mt-3 text-xs">
          <span className="text-on-surface-variant">
            {guestIncome > 0 ? t('dashboard.inclGuests', { amount: formatPKR(guestIncome) }) : t('dashboard.pendingRent')}
          </span>
          {guestIncome === 0 && <span className={`font-bold ${pendingAmount > 0 ? 'text-pending-amber' : 'text-success-green'}`}>{formatPKR(pendingAmount)}</span>}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="bg-surface-card rounded-3xl p-md custom-shadow">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-headline-sm text-headline-sm">{t('dashboard.recentActivity')}</h3>
          <button onClick={() => navigate('/history')} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-surface-container">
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
          {(activityQ.data ?? []).slice(0, 4).map((item) => (
            <li key={item.id} className="py-2.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: item.iconBg }}>
                <span className="material-symbols-outlined" style={{ color: item.iconColor, fontSize: 18 }}>
                  {item.icon}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-body-sm font-medium truncate">{item.title}</p>
                <p className="text-xs text-on-surface-variant truncate">{item.subtitle} · {formatDate(item.date)}</p>
              </div>
              {item.amount != null && <span className="font-semibold text-body-sm">{formatPKR(item.amount)}</span>}
            </li>
          ))}
        </ul>
      </section>

      {/* Month picker modal */}
      {showMonthPicker && createPortal(
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4" onClick={() => setShowMonthPicker(false)}>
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
        </div>,
        document.body
      )}
    </>
  );
}