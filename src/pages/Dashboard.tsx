import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { getAllStudents } from '../lib/tenants';
import { getAllPayments, refreshRentRowsDaily } from '../lib/payments';
import { getAllGuests } from '../lib/guests';
import { buildDues } from '../domain/collection';
import { depositsByTenant } from '../domain/deposits';
import { getDepositEntries } from '../lib/deposits';
import { computeIncomeAndPending, getCurrentPeriod } from '../domain/period';
import { formatPKR, monthName } from '../utils/format';
import DuesBoard from './dashboard/DuesBoard';
import Overview from './dashboard/Overview';

// Home screen: this month's collection, who owes today, then the overview.
export default function Dashboard() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const { ownerName, hostelName } = useOwnerProfile();
  const qc = useQueryClient();
  const hostelId = hostel!.id;

  useEffect(() => {
    // Rent rows are made by the nightly database job; this is a once-a-day safety net.
    refreshRentRowsDaily(hostelId)
      .then((ran) => {
        if (ran) qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      })
      .catch(() => undefined); // still shows saved data if this fails (e.g. weak signal)
  }, [hostelId]);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const depositsQ = useQuery({ queryKey: ['deposits', hostelId], queryFn: () => getDepositEntries(hostelId) });
  const students = studentsQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const loading = studentsQ.isLoading || paymentsQ.isLoading;

  const dues = buildDues(students, payments);
  const period = getCurrentPeriod();
  const { rentIncome, pendingAmount } = computeIncomeAndPending(students, payments, guestsQ.data ?? [], period);
  const expected = rentIncome + pendingAmount;
  const pct = expected > 0 ? Math.round((rentIncome / expected) * 100) : 0;
  const owingCount = dues.overdue.length + dues.today.length;
  const held = depositsByTenant(depositsQ.data ?? []);
  const heldTotal = [...held.values()].reduce((s, n) => s + n, 0);

  return (
    <AppLayout title={t('nav.today')}>
      <section>
        <h1 className="font-headline-md text-headline-md">
          {ownerName ? t('dashboard.greetingName', { name: ownerName }) : t('dashboard.greeting')}
        </h1>
        <p className="text-body-sm text-on-surface-variant mt-1">{t('dashboard.subtitle', { hostel: hostelName || t('dashboard.yourHostel') })}</p>
      </section>

      {/* This month: two separate cards, collected and still pending */}
      <section>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-widest mb-2">
          {t('dues.thisMonth', { month: `${monthName(period.month)} ${period.year}` })}
        </p>
        <div className="grid grid-cols-2 gap-card-gap">
          <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow flex flex-col">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-on-primary/10 flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>savings</span>
              </span>
              <p className="text-xs md:text-body-sm opacity-80">{t('dues.collected')}</p>
            </div>
            <p className="font-currency-display text-[22px] md:text-[32px] leading-tight mt-3 truncate">{formatPKR(rentIncome)}</p>
            <div className="h-1.5 rounded-full bg-on-primary/15 mt-auto overflow-hidden" aria-hidden>
              <div className="h-full bg-on-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="text-[11px] md:text-xs opacity-70 mt-2.5">{t('dues.collectedPct', { pct })}</p>
          </div>

          <div className="bg-surface-card rounded-2xl p-md custom-shadow flex flex-col">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-pending-amber/15 flex items-center justify-center">
                <span className="material-symbols-outlined text-pending-amber" style={{ fontSize: 18 }}>hourglass_top</span>
              </span>
              <p className="text-xs md:text-body-sm text-on-surface-variant">{t('dues.pending')}</p>
            </div>
            <p className={`font-currency-display text-[22px] md:text-[32px] leading-tight mt-3 truncate ${pendingAmount > 0 ? 'text-pending-amber' : 'text-success-green'}`}>
              {formatPKR(pendingAmount)}
            </p>
            <p className="text-[11px] md:text-xs text-on-surface-variant mt-auto pt-3">
              {owingCount > 0 ? t('dues.pendingFrom', { count: owingCount }) : t('dues.allClear')}
            </p>
          </div>
        </div>
      </section>

      {/* Security deposits: money that belongs to tenants until they leave */}
      {heldTotal > 0 && (
        <div className="bg-surface-card rounded-2xl p-md custom-shadow flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-tint-blue flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-accent-blue" style={{ fontSize: 20 }}>account_balance</span>
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-body-sm font-semibold">{t('deposit.dashboardTitle')}</p>
            <p className="text-xs text-on-surface-variant">{t('deposit.dashboardFrom', { count: held.size })}</p>
          </div>
          <p className="font-currency-display text-headline-sm whitespace-nowrap">{formatPKR(heldTotal)}</p>
        </div>
      )}

      <DuesBoard dues={dues} loading={loading} />

      <Overview />
    </AppLayout>
  );
}
