import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import { Badge } from '../../components/ui/Field';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { formatPhone } from '../../domain/validation';
import { deactivateStudent, getAllStudents, reactivateStudent } from '../../lib/tenants';
import { getAllPayments, refreshRentRows } from '../../lib/payments';
import { getNextDueDate } from '../../domain/rentCycle';
import { formatPKR, formatDate, monthName } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';
import { confirmMarkLeft, useStudentPaymentInfo } from './useStudentPaymentInfo';

export default function StudentDetailPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { month, year } = getCurrentPeriod();
  const [payModalOpen, setPayModalOpen] = useState(false);

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsAllQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });

  const student = (studentsQ.data ?? []).find((s) => s.id === studentId);
  const history = (paymentsAllQ.data ?? [])
    .filter((p) => p.studentId === studentId)
    .sort((a, b) => (b.year - a.year) || (b.month - a.month));

  const { payment, payMut, overdue, dueYet, isPartiallyPaid, reminderLink } = useStudentPaymentInfo(
    student ?? { id: studentId!, joinDate: new Date().toISOString(), phone: undefined, name: '' } as any,
    hostelId,
    month,
    year
  );

  const invalidateList = () => qc.invalidateQueries({ queryKey: ['students', hostelId] });
  const deactivateMut = useMutation({ mutationFn: () => deactivateStudent(student!.id), onSuccess: invalidateList, meta: { successMessage: t('tenants.markedLeft') } });
  const reactivateMut = useMutation({
    mutationFn: async () => {
      await reactivateStudent(student!.id);
      await refreshRentRows(hostelId).catch(() => undefined);
    },
    onSuccess: () => {
      invalidateList();
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
    },
    meta: { successMessage: t('tenants.reactivated') },
  });

  const handleToggleActive = async () => {
    if (!student) return;
    if (student.active) {
      if (await confirmMarkLeft(confirm, student.name)) deactivateMut.mutate();
    } else {
      reactivateMut.mutate();
    }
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
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('tenants.notFound')}</p>
          <button onClick={() => navigate('/students')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('tenants.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const statusBadge = !student.active ? (
    <Badge tone="neutral">{t('common.inactive')}</Badge>
  ) : payment?.paid ? (
    <Badge tone="success">{t('common.paid')}</Badge>
  ) : isPartiallyPaid ? (
    <Badge tone="amber">{t('finance.partial')}</Badge>
  ) : overdue ? (
    <Badge tone="error">{t('tenants.status.overdue')}</Badge>
  ) : dueYet ? (
    <Badge tone="amber">{t('common.unpaid')}</Badge>
  ) : (
    <Badge tone="neutral">{t('tenants.status.upcoming')}</Badge>
  );

  return (
    <AppLayout title={t('tenants.profile')}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/students')} aria-label={t('common.back')} className="p-2 rounded-full hover:bg-surface-container">
            <span className="material-symbols-outlined rtl-flip">arrow_back</span>
          </button>
          <h1 className="font-headline-md text-headline-md">{t('tenants.profile')}</h1>
        </div>
        <button
          onClick={() => navigate('/students', { state: { openEditFor: student.id } })}
          className="p-2 rounded-full hover:bg-surface-container"
          title={t('common.edit')}
          aria-label={t('common.edit')}
        >
          <span className="material-symbols-outlined">edit</span>
        </button>
      </div>

      {/* Profile card */}
      <div className="bg-surface-card rounded-2xl p-lg custom-shadow flex flex-col items-center text-center">
        <div className="relative mb-3">
          <div className="w-20 h-20 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-2xl">
            {student.name[0]?.toUpperCase()}
          </div>
          {student.active && (
            <span className="absolute bottom-1 end-1 w-4 h-4 rounded-full bg-success-green border-2 border-surface-card" />
          )}
        </div>
        <p className="font-headline-sm text-headline-sm">{student.name}</p>
        <div className="flex items-center gap-2 mt-2">
          <span className="px-3 py-1 bg-surface-container rounded-full text-xs font-semibold text-on-surface-variant">
            {student.roomName ?? t('tenants.noRoom')} · {t('tenants.bedLabel', { bed: student.bed })}
          </span>
          <Badge tone={student.active ? 'success' : 'neutral'}>{student.active ? t('common.active') : t('common.inactive')}</Badge>
        </div>
        {student.phone && <p className="text-xs text-on-surface-variant mt-2">{formatPhone(student.phone)}</p>}
        <p className="text-xs text-on-surface-variant">{t('tenants.joinedOn', { date: formatDate(student.joinDate) })}</p>

        {student.active && (
          <div className="mt-3 px-4 py-2 bg-pending-amber/10 rounded-full flex items-center gap-2">
            <span className="material-symbols-outlined text-pending-amber" style={{ fontSize: 16 }}>calendar_month</span>
            <span className="text-xs font-semibold text-pending-amber">
              {t('tenants.nextDue', { date: formatDate(getNextDueDate(student.joinDate)) })}
            </span>
          </div>
        )}
      </div>

      {/* Current month payment card */}
      {student.active && (
        <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs opacity-60">{t('tenants.monthlyRent')} · {monthName(month)} {year}</p>
            {statusBadge}
          </div>
          <p className="font-currency-display text-[32px] font-bold">{formatPKR(payment?.amount ?? student.rent)}</p>
          {isPartiallyPaid && payment && (
            <p className="text-xs opacity-70 mt-1">
              {t('tenants.partialLine', { paid: formatPKR(payment.paidAmount), total: formatPKR(payment.amount), left: formatPKR(payment.amount - payment.paidAmount) })}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 mt-3">
            {payment?.paid ? (
              <div className="col-span-2 bg-on-primary/10 rounded-full py-3 flex items-center justify-center gap-2 text-sm font-semibold opacity-70">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>check</span>
                {t('tenants.recorded')}
              </div>
            ) : dueYet ? (
              <>
                <button
                  onClick={() => setPayModalOpen(true)}
                  className="bg-on-primary/15 hover:bg-on-primary/25 rounded-full py-3 text-sm font-semibold transition-colors"
                >
                  {isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
                </button>
                {reminderLink ? (
                  <a
                    href={reminderLink}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-on-primary/15 hover:bg-on-primary/25 rounded-full py-3 text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chat</span>
                    {t('common.whatsapp')}
                  </a>
                ) : (
                  <div className="bg-on-primary/5 rounded-full py-3 text-sm font-semibold opacity-40 flex items-center justify-center">{t('tenants.noPhone')}</div>
                )}
              </>
            ) : (
              <div className="col-span-2 bg-on-primary/5 rounded-full py-3 flex items-center justify-center text-sm font-semibold opacity-50">
                {t('tenants.notDueYet')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment history */}
      <div>
        <p className="font-headline-sm text-headline-sm mb-3">{t('tenants.paymentHistory')}</p>
        {history.length === 0 ? (
          <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
            <p className="text-body-sm text-on-surface-variant">{t('tenants.noPayments')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((p) => (
              <div key={p.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>account_balance_wallet</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-semibold">{monthName(p.month)} {p.year}</p>
                  <p className="text-xs text-on-surface-variant">{p.paidDate ? formatDate(p.paidDate) : t('finance.notPaidYet')}</p>
                </div>
                <div className="text-end">
                  <p className="text-body-sm font-semibold">{formatPKR(p.amount)}</p>
                  {p.paid ? (
                    <Badge tone="success">{t('common.paid')}</Badge>
                  ) : p.paidAmount > 0 ? (
                    <Badge tone="amber">{t('finance.partial')}</Badge>
                  ) : (
                    <Badge tone="error">{t('common.unpaid')}</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={handleToggleActive}
        disabled={deactivateMut.isPending || reactivateMut.isPending}
        className={`w-full py-3.5 rounded-full font-body-lg text-body-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${
          student.active ? 'bg-error-container text-error' : 'bg-primary text-on-primary'
        }`}
      >
        <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>{student.active ? 'logout' : 'login'}</span>
        {student.active ? t('tenants.markLeft') : t('tenants.reactivate')}
      </button>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(collected, promiseDate) =>
            payMut.mutate({ collected: payment.paidAmount + collected, promiseDate }, { onSuccess: () => setPayModalOpen(false) })
          }
        />
      )}
    </AppLayout>
  );
}