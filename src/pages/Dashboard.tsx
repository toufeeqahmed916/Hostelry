import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import Ring from '../components/ui/Ring';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { getAllStudents } from '../lib/tenants';
import { getAllPayments, refreshRentRowsDaily } from '../lib/payments';
import { getAllGuests } from '../lib/guests';
import { getAllRooms } from '../lib/rooms';
import { buildDues } from '../domain/collection';
import { depositsByTenant } from '../domain/deposits';
import { getDepositEntries } from '../lib/deposits';
import HostelSwitcher from '../components/HostelSwitcher';
import AllHostels from './dashboard/AllHostels';
import { computeIncomeAndPending, getCurrentPeriod } from '../domain/period';
import { formatPKR, monthName } from '../utils/format';
import DuesBoard from './dashboard/DuesBoard';
import Overview from './dashboard/Overview';
import GrowthTools from './dashboard/GrowthTools';

const QUICK = [
  { label: 'dashboard.addTenant', icon: 'person_add', tone: 'from-emerald-400 to-green-600', to: '/students' },
  { label: 'dashboard.addExpense', icon: 'receipt_long', tone: 'from-rose-400 to-red-500', to: '/finance' },
  { label: 'dashboard.addRoom', icon: 'add_home', tone: 'from-sky-400 to-blue-600', to: '/rooms' },
  { label: 'dashboard.addStaff', icon: 'badge', tone: 'from-violet-400 to-purple-600', to: '/staff' },
];

// Home screen: one summary card for this month, quick actions, who owes, then the money overview.
export default function Dashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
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
  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const depositsQ = useQuery({ queryKey: ['deposits', hostelId], queryFn: () => getDepositEntries(hostelId) });
  const students = studentsQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const loading = studentsQ.isLoading || paymentsQ.isLoading;

  const dues = buildDues(students, payments);
  const period = getCurrentPeriod();
  const { rentIncome, pendingAmount } = computeIncomeAndPending(students, payments, guests, period);
  const expected = rentIncome + pendingAmount;
  const pct = expected > 0 ? Math.round((rentIncome / expected) * 100) : 0;
  const owingCount = dues.overdue.length + dues.today.length;
  const held = depositsByTenant(depositsQ.data ?? []);
  const heldTotal = [...held.values()].reduce((s, n) => s + n, 0);
  const beds = (roomsQ.data ?? []).reduce((s, r) => s + r.beds, 0);
  const used = students.filter((s) => s.active).length + guests.filter((g) => g.active).length;

  const tiles = [
    { icon: 'hourglass_top', label: t('dues.pending'), value: formatPKR(pendingAmount), tone: pendingAmount > 0 ? 'text-amber-300' : 'text-emerald-300' },
    { icon: 'account_balance', label: t('dashboard.depositsShort'), value: formatPKR(heldTotal), tone: 'text-sky-300' },
    { icon: 'bed', label: t('dashboard.bedsShort'), value: `${used}/${beds}`, tone: 'text-violet-300' },
  ];

  return (
    <AppLayout title={t('nav.today')}>
      <div className="md:hidden -mb-2"><HostelSwitcher tone="surface" /></div>
      <section className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-headline-md text-headline-md leading-tight">
            {ownerName ? t('dashboard.greetingName', { name: ownerName }) : t('dashboard.greeting')}
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-0.5">{t('dashboard.subtitle', { hostel: hostelName || t('dashboard.yourHostel') })}</p>
        </div>
      </section>

      <div className="grid lg:grid-cols-[1.2fr_1fr] gap-lg items-start">
        <div className="space-y-lg min-w-0">
          {/* This month in one card */}
          <section className="rounded-3xl bg-primary text-on-primary p-md md:p-lg custom-shadow-lg relative overflow-hidden animate-[fadeUp_.3s_ease-out]">
            <div className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-on-primary/5" aria-hidden />
            <div className="flex items-center gap-4 relative">
              <Ring pct={pct} size={84} stroke={9}>
                <span className="font-bold text-lg leading-none">{pct}%</span>
                <span className="text-[10px] opacity-70 mt-0.5">{t('dashboard.collectedShort')}</span>
              </Ring>
              <div className="flex-1 min-w-0">
                <p className="text-xs opacity-70">{t('dues.thisMonth', { month: `${monthName(period.month)} ${period.year}` })}</p>
                <p className="font-currency-display text-[28px] md:text-[34px] leading-tight truncate">{formatPKR(rentIncome)}</p>
                <p className="text-xs opacity-70 truncate">{t('dashboard.ofExpected', { amount: formatPKR(expected) })}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4 relative">
              {tiles.map((x) => (
                <div key={x.icon} className="rounded-2xl bg-on-primary/10 px-2.5 py-2.5 min-w-0">
                  <span className={`material-symbols-outlined ${x.tone}`} style={{ fontSize: 18 }}>{x.icon}</span>
                  <p className="font-bold text-[12px] min-[400px]:text-body-sm truncate mt-0.5">{x.value}</p>
                  <p className="text-[11px] opacity-70 truncate">{x.label}</p>
                </div>
              ))}
            </div>
            <p className="text-xs opacity-80 mt-3 relative flex items-center gap-1.5">
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{owingCount > 0 ? 'info' : 'verified'}</span>
              {owingCount > 0 ? t('dues.pendingFrom', { count: owingCount }) : t('dues.allClear')}
            </p>
          </section>

          {/* Quick actions: round buttons in one row */}
          <section className="grid grid-cols-4 gap-2">
            {QUICK.map((a) => (
              <button key={a.to} onClick={() => navigate(a.to, { state: { openAdd: true } })} className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform">
                <span className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${a.tone} text-white flex items-center justify-center shadow-md`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 24 }}>{a.icon}</span>
                </span>
                <span className="text-[11px] font-semibold text-center leading-tight">{t(a.label)}</span>
              </button>
            ))}
          </section>

          <GrowthTools />

          <DuesBoard dues={dues} loading={loading} />
        </div>

        <div className="space-y-lg min-w-0">
          <AllHostels />
          <Overview />
        </div>
      </div>
    </AppLayout>
  );
}
