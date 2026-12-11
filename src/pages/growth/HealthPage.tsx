import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/layout/AppLayout';
import Ring from '../../components/ui/Ring';
import { SkeletonList } from '../../components/ui/Skeleton';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { getAllGuests } from '../../lib/guests';
import { getAllRooms } from '../../lib/rooms';
import { getAllExpenses } from '../../lib/expenses';
import { getDepositEntries } from '../../lib/deposits';
import { buildHealth, type HealthGrade } from '../../domain/growth';
import { getCurrentPeriod, type Period } from '../../domain/period';
import { formatPKR, monthName } from '../../utils/format';
import { shareCardImage } from './shareImage';

const GRADE: Record<HealthGrade, { tone: string; icon: string }> = {
  good: { tone: 'from-emerald-600 to-teal-800', icon: 'sentiment_very_satisfied' },
  ok: { tone: 'from-amber-500 to-orange-700', icon: 'sentiment_neutral' },
  low: { tone: 'from-rose-600 to-red-800', icon: 'sentiment_dissatisfied' },
};

const step = (p: Period, by: number): Period => {
  const d = new Date(p.year, p.month - 1 + by, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
};

// Monthly health card: beds filled, rent collected, profit vs last month, biggest dues.
export default function HealthPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const { hostelName } = useOwnerProfile();
  const hostelId = hostel!.id;
  const now = getCurrentPeriod();
  const [period, setPeriod] = useState<Period>(now);
  const [busy, setBusy] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  const q = {
    students: useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) }),
    payments: useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) }),
    guests: useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) }),
    rooms: useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) }),
    expenses: useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) }),
    deposits: useQuery({ queryKey: ['deposits', hostelId], queryFn: () => getDepositEntries(hostelId) }),
  };
  const loading = Object.values(q).some((x) => x.isLoading);
  const h = buildHealth(period, {
    students: q.students.data ?? [], payments: q.payments.data ?? [], guests: q.guests.data ?? [],
    rooms: q.rooms.data ?? [], expenses: q.expenses.data ?? [], deposits: q.deposits.data ?? [],
  });
  const g = GRADE[h.grade];
  const month = `${monthName(period.month)} ${period.year}`;
  const up = h.profitChange >= 0;
  const isNow = period.year === now.year && period.month === now.month;

  const share = async () => {
    if (!card.current || busy) return;
    setBusy(true);
    try {
      const text = t('growth.health.shareText', { name: hostelName, month, occupancy: h.occupancyPct, collection: h.collectionPct, profit: formatPKR(h.profit) });
      await shareCardImage(card.current, `health-${period.year}-${String(period.month).padStart(2, '0')}.png`, text);
    } catch {
      toast.error(t('receipt.imageFailed'));
    } finally {
      setBusy(false);
    }
  };

  const arrow = 'w-10 h-10 rounded-full bg-surface-card border border-border-subtle flex items-center justify-center disabled:opacity-30';
  const stat = (label: string, pct: number, sub: string) => (
    <div className="rounded-2xl bg-white/10 p-3 flex items-center gap-3 min-w-0">
      <Ring pct={pct} size={56} stroke={7}><span className="font-bold text-[13px]">{pct}%</span></Ring>
      <div className="min-w-0">
        <p className="text-[12px] opacity-80">{label}</p>
        <p className="text-[12px] font-semibold truncate">{sub}</p>
      </div>
    </div>
  );

  return (
    <AppLayout title={t('growth.health.title')}>
      <div className="max-w-xl mx-auto w-full space-y-md">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} aria-label={t('common.back')} className={arrow}>
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>arrow_back</span>
          </button>
          <div className="flex-1 flex items-center justify-center gap-2">
            <button onClick={() => setPeriod(step(period, -1))} aria-label={t('hisaab.prevMonth')} className={arrow}><span className="material-symbols-outlined rtl-flip">chevron_left</span></button>
            <p className="font-bold text-body-md min-w-[120px] text-center">{month}</p>
            <button onClick={() => setPeriod(step(period, 1))} disabled={isNow} aria-label={t('hisaab.nextMonth')} className={arrow}><span className="material-symbols-outlined rtl-flip">chevron_right</span></button>
          </div>
        </div>

        {loading ? <SkeletonList rows={3} /> : (
          <div ref={card} className={`rounded-3xl bg-gradient-to-br ${g.tone} text-white p-md md:p-lg custom-shadow-lg relative overflow-hidden`}>
            <div className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-white/10" aria-hidden />
            <div className="flex items-center gap-3 relative">
              <span className="material-symbols-outlined" style={{ fontSize: 40 }}>{g.icon}</span>
              <div className="min-w-0">
                <p className="text-xs opacity-80">{hostelName} · {month}</p>
                <p className="font-headline-sm text-headline-sm leading-tight">{t(`growth.health.grade.${h.grade}`)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4 relative">
              {stat(t('growth.health.occupancy'), h.occupancyPct, t('growth.health.bedsLine', { used: h.bedsUsed, total: h.beds }))}
              {stat(t('growth.health.collection'), h.collectionPct, t('growth.health.collectionSub'))}
            </div>
            <div className="mt-2 rounded-2xl bg-white/10 p-3 relative">
              <p className="text-[12px] opacity-80">{h.profit >= 0 ? t('hisaab.profit') : t('hisaab.loss')}</p>
              <div className="flex items-end justify-between gap-2">
                <p className="font-currency-display text-[26px] leading-tight">{formatPKR(Math.abs(h.profit))}</p>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 ${up ? 'bg-emerald-300/25' : 'bg-rose-300/25'}`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>{up ? 'trending_up' : 'trending_down'}</span>
                  {t(up ? 'growth.health.moreThanLast' : 'growth.health.lessThanLast', { amount: formatPKR(Math.abs(h.profitChange)) })}
                </span>
              </div>
            </div>
            <div className="mt-2 rounded-2xl bg-white/10 p-3 relative">
              <p className="text-[12px] opacity-80 mb-1">{t('growth.health.topDues')}</p>
              {h.topOverdue.length === 0 ? (
                <p className="text-body-sm font-semibold">{t('hisaab.allPaid')}</p>
              ) : h.topOverdue.map((o) => (
                <p key={o.studentId} className="flex justify-between gap-2 text-body-sm">
                  <span className="truncate">{o.name}{o.room ? ` · ${o.room}` : ''}</span>
                  <span className="font-bold shrink-0">{formatPKR(o.owed)}</span>
                </p>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-on-surface-variant">{t(`growth.health.tips.${h.grade}`)}</p>

        <button onClick={share} disabled={busy || loading} className="w-full py-3 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center gap-2 disabled:opacity-50">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>share</span>
          {t('growth.health.share')}
        </button>
      </div>
    </AppLayout>
  );
}
