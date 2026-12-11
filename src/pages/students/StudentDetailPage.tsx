import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { useAuth } from '../../contexts/AuthContext';
import { getAllStudents, reactivateStudent } from '../../lib/tenants';
import { getDepositEntries } from '../../lib/deposits';
import { depositHeld } from '../../domain/deposits';
import TenantProfileCard, { TenantAvatar } from './profile/TenantProfileCard';
import DepositCard from './profile/DepositCard';
import ReceiptsList from './profile/ReceiptsList';
import SettlementSheet from './profile/SettlementSheet';
import PaymentHistory from './profile/PaymentHistory';
import ExtraCharge from './profile/ExtraCharge';
import { getAllPayments, refreshRentRows } from '../../lib/payments';
import { getNextDueDate } from '../../domain/rentCycle';
import { formatPKR, formatDate, monthName } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';
import type { Student } from '../../types';
import StudentStatusBadge from './StudentStatusBadge';
import { useStudentPaymentInfo } from './useStudentPaymentInfo';
import { bedShort } from '../../utils/beds';

type Tab = 'info' | 'payments' | 'deposit';
const circle = 'flex flex-col items-center gap-1 text-[11px] font-semibold';
const dot = 'w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center active:scale-95 transition-transform';

// One tenant: a header card with one-tap actions, this month's rent, then tabs
// (Details / Payments / Deposit) so nothing needs a long scroll.
export default function StudentDetailPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const { month, year } = getCurrentPeriod();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('info');
  const location = useLocation();
  useEffect(() => {
    if ((location.state as { checkout?: boolean } | null)?.checkout) {
      setCheckoutOpen(true);
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsAllQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const depositsQ = useQuery({ queryKey: ['deposits', hostelId], queryFn: () => getDepositEntries(hostelId) });
  const deposits = depositsQ.data ?? [];

  const student = (studentsQ.data ?? []).find((s) => s.id === studentId);
  const history = (paymentsAllQ.data ?? [])
    .filter((p) => p.studentId === studentId)
    .sort((a, b) => (b.year - a.year) || (b.month - a.month));

  const { payment, payMut, dueYet, isPartiallyPaid, reminderLink, status } = useStudentPaymentInfo(
    student ?? ({ id: studentId!, joinDate: new Date().toISOString(), phone: undefined, name: '' } as unknown as Student),
    hostelId,
    month,
    year
  );

  const reactivateMut = useMutation({
    mutationFn: async () => {
      await reactivateStudent(student!.id);
      await refreshRentRows(hostelId).catch(() => undefined);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students', hostelId] });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
    },
    meta: { successMessage: t('tenants.reactivated') },
  });

  const handleToggleActive = () => {
    if (!student) return;
    if (student.active) setCheckoutOpen(true); // checkout settles the deposit, then marks as left
    else reactivateMut.mutate();
  };

  if (studentsQ.isLoading) {
    return (
      <AppLayout title={t('tenants.profile')}>
        <SkeletonList rows={3} />
      </AppLayout>
    );
  }

  if (!student) {
    return (
      <AppLayout title={t('tenants.profile')}>
        <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('tenants.notFound')}</p>
          <button onClick={() => navigate('/students')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('tenants.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const held = depositHeld(deposits, student.id);
  const tabs: { key: Tab; label: string; badge?: string }[] = [
    { key: 'info', label: t('tenants.tabs.info') },
    { key: 'payments', label: t('tenants.tabs.payments'), badge: history.length ? String(history.length) : undefined },
    { key: 'deposit', label: t('tenants.tabs.deposit'), badge: held ? formatPKR(held) : undefined },
  ];
  const paidPct = payment ? Math.round((payment.paidAmount / Math.max(1, payment.amount)) * 100) : 0;

  return (
    <AppLayout title={t('tenants.profile')}>
      <div className="max-w-2xl mx-auto w-full space-y-lg">
        {/* Who: photo, name, room, and one-tap actions */}
        <section className="rounded-3xl bg-gradient-to-br from-zinc-900 to-zinc-700 text-white p-md md:p-lg custom-shadow-lg relative overflow-hidden">
          <div className="absolute -top-20 -end-20 w-56 h-56 rounded-full bg-white/5" aria-hidden />
          <div className="flex items-center justify-between relative">
            <button onClick={() => navigate('/students')} aria-label={t('common.back')} className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
              <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>arrow_back</span>
            </button>
            <StudentStatusBadge status={status} student={student} />
          </div>
          <div className="flex items-center gap-4 mt-3 relative">
            <div className="relative shrink-0">
              <TenantAvatar student={student} size="w-20 h-20 text-2xl ring-4 ring-white/15" />
              {student.active && <span className="absolute bottom-1 end-1 w-4 h-4 rounded-full bg-success-green border-2 border-zinc-800" />}
            </div>
            <div className="min-w-0">
              <h1 className="font-headline-sm text-headline-sm truncate">{student.name}</h1>
              <p className="text-xs opacity-75 truncate">{[student.roomName ?? t('tenants.noRoom'), t('tenants.bedLabel', { bed: bedShort(student.bed) })].join(' · ')}</p>
              <p className="text-xs opacity-75 truncate">{t('tenants.joinedOn', { date: formatDate(student.joinDate) })}</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-4 relative">
            {student.phone ? (
              <a href={`tel:${student.phone}`} className={circle}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</a>
            ) : (
              <span className={`${circle} opacity-40`}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</span>
            )}
            {student.phone ? (
              <a href={reminderLink ?? `https://wa.me/${student.phone}`} target="_blank" rel="noreferrer" className={circle}>
                <span className={`${dot} !bg-success-green`}><span className="material-symbols-outlined">chat</span></span>{t('common.whatsapp')}
              </a>
            ) : (
              <span className={`${circle} opacity-40`}><span className={dot}><span className="material-symbols-outlined">chat</span></span>{t('common.whatsapp')}</span>
            )}
            <button onClick={() => navigate('/students', { state: { openEditFor: student.id } })} className={circle}>
              <span className={dot}><span className="material-symbols-outlined">edit</span></span>{t('common.edit')}
            </button>
            <button onClick={() => setTab('deposit')} className={circle}>
              <span className={dot}><span className="material-symbols-outlined">account_balance</span></span>{t('tenants.tabs.deposit')}
            </button>
          </div>
        </section>

        {/* This month */}
        {student.active && (
          <section className="bg-surface-card rounded-3xl p-md custom-shadow">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-on-surface-variant">{t('tenants.monthlyRent')} · {monthName(month)} {year}</p>
                <p className="font-currency-display text-[28px] leading-tight">{formatPKR(payment?.amount ?? student.rent)}</p>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-pending-amber/10 text-pending-amber text-[11px] font-semibold flex items-center gap-1 shrink-0">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>calendar_month</span>
                {t('tenants.nextDue', { date: formatDate(getNextDueDate(student.joinDate)) })}
              </span>
            </div>
            {isPartiallyPaid && payment && (
              <>
                <div className="h-2 rounded-full bg-surface-container mt-3 overflow-hidden">
                  <div className="h-full bg-pending-amber rounded-full" style={{ width: `${paidPct}%` }} />
                </div>
                <p className="text-xs text-on-surface-variant mt-1.5">
                  {t('tenants.partialLine', { paid: formatPKR(payment.paidAmount), total: formatPKR(payment.amount), left: formatPKR(payment.amount - payment.paidAmount) })}
                </p>
              </>
            )}
            {payment && <ExtraCharge payment={payment} hostelId={hostelId} />}
            <div className="mt-3">
              {payment?.paid ? (
                <div className="rounded-full py-3 bg-success-green/10 text-success-green flex items-center justify-center gap-2 text-sm font-semibold">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>check_circle</span>
                  {t('tenants.recorded')}
                </div>
              ) : dueYet && payment ? (
                <button onClick={() => setPayModalOpen(true)} className="w-full rounded-full py-3 bg-primary text-on-primary text-sm font-bold active:scale-[0.98] transition-transform">
                  {isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
                </button>
              ) : (
                <div className="rounded-full py-3 bg-surface-container flex items-center justify-center text-sm font-semibold text-on-surface-variant">{t('tenants.notDueYet')}</div>
              )}
            </div>
          </section>
        )}

        {/* Tabs instead of one long page */}
        <div className="bg-surface-container rounded-full p-1 grid grid-cols-3 gap-1" role="tablist">
          {tabs.map((x) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={tab === x.key}
              onClick={() => setTab(x.key)}
              className={`rounded-full py-2 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 min-w-0 transition-all ${tab === x.key ? 'bg-surface-card shadow-sm text-on-surface' : 'text-on-surface-variant'}`}
            >
              <span className="truncate">{x.label}</span>
              {x.badge && <span className="px-1.5 rounded-full bg-surface-container-high text-[10px] truncate">{x.badge}</span>}
            </button>
          ))}
        </div>

        <div key={tab} className="space-y-lg animate-[fadeUp_.25s_ease-out]">
          {tab === 'info' && (
            <>
              <TenantProfileCard student={student} />
              <button
                onClick={handleToggleActive}
                disabled={reactivateMut.isPending}
                className={`w-full py-3.5 rounded-full font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${
                  student.active ? 'bg-error-container text-error' : 'bg-primary text-on-primary'
                }`}
              >
                <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>{student.active ? 'logout' : 'login'}</span>
                {student.active ? t('tenants.markLeft') : t('tenants.reactivate')}
              </button>
            </>
          )}
          {tab === 'payments' && (
            <>
              <PaymentHistory history={history} />
              <ReceiptsList studentId={student.id} />
            </>
          )}
          {tab === 'deposit' && <DepositCard student={student} entries={deposits} held={held} />}
        </div>
      </div>

      <SettlementSheet
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        student={student}
        deposit={held}
        payments={paymentsAllQ.data ?? []}
      />

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(v) =>
            payMut.mutate({ ...v, collected: payment.paidAmount + v.collected }, { onSuccess: () => setPayModalOpen(false) })
          }
        />
      )}
    </AppLayout>
  );
}
