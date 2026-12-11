import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Field, inputClass } from '../../components/ui/Field';
import { BackRow, HeroCard, ListCard, Segmented } from '../../components/ui/kit';
import { roleLook } from './StaffPage';
import StaffMoneyCard from './StaffMoneyCard';
import { MoneyInput } from '../../components/ui/inputs';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { formatPhone, validateAmount } from '../../domain/validation';
import { computeSalaryPayout } from '../../domain/salary';
import { useAuth } from '../../contexts/AuthContext';
import { deleteStaffMember, getAdvancesByStaff, getAllStaff, getSalaryPayments, giveAdvance, paySalary, unmarkSalaryPaid } from '../../lib/staff';
import { formatDate, formatPKR, monthName } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';

export default function StaffDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  const { month, year } = getCurrentPeriod();
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [tab, setTab] = useState<'salary' | 'advances'>('salary');
  const [advanceForm, setAdvanceForm] = useState({ amount: 0, notes: '' });

  const staffQ = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId) });
  const salaryQ = useQuery({ queryKey: ['salary-payments', hostelId], queryFn: () => getSalaryPayments(hostelId) });
  const advancesQ = useQuery({ queryKey: ['staff-advances', hostelId, staffId], queryFn: () => getAdvancesByStaff(hostelId, staffId!), enabled: !!staffId });

  const staff = (staffQ.data ?? []).find((s) => s.id === staffId);
  const allPayments = (salaryQ.data ?? []).filter((p) => p.staffId === staffId);
  const currentPayment = allPayments.find((p) => p.month === month && p.year === year);
  const isPaid = !!currentPayment?.paid;
  const advances = advancesQ.data ?? [];
  const pendingAdvances = advances.filter((a) => !a.settled);
  const { advanceTotal: pendingTotal, netAmount: netPayout } = computeSalaryPayout(staff?.salary ?? 0, pendingAdvances, staff?.name ?? '');

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['salary-payments', hostelId] });
    qc.invalidateQueries({ queryKey: ['expenses', hostelId] });
    qc.invalidateQueries({ queryKey: ['staff-advances', hostelId, staffId] });
  };

  const payMut = useMutation({
    mutationFn: () => paySalary(hostelId, staff!.id, staff!.name, month, year, staff!.salary),
    onSuccess: invalidate,
    meta: { successMessage: t('staff.salaryPaid') },
  });
  const undoMut = useMutation({
    mutationFn: () => unmarkSalaryPaid(currentPayment!.id, currentPayment!.expenseId ?? null, hostelId, staff!.id, currentPayment!.paidDate ?? null),
    onSuccess: invalidate,
    meta: { successMessage: t('staff.salaryUndone') },
  });
  const advanceMut = useMutation({
    mutationFn: () => giveAdvance(hostelId, staff!.id, staff!.name, advanceForm.amount, advanceForm.notes || undefined),
    onSuccess: () => { invalidate(); setAdvanceModalOpen(false); setAdvanceForm({ amount: 0, notes: '' }); },
    meta: { successMessage: t('staff.advanceRecorded') },
  });
  const removeMut = useMutation({
    mutationFn: () => deleteStaffMember(staff!.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff', hostelId] }); navigate('/staff'); },
    meta: { successMessage: t('staff.removed') },
  });

  const handleUndo = async () => {
    const ok = await confirm({
      title: t('staff.undoTitle'),
      message: t('staff.undoMessage'),
      confirmLabel: t('staff.undoPayment'),
      danger: true,
    });
    if (ok) undoMut.mutate();
  };
  const handleRemove = async () => {
    const ok = await confirm({
      title: t('staff.removeTitle', { name: staff?.name ?? '' }),
      message: t('staff.removeMessage'),
      confirmLabel: t('staff.remove'),
      danger: true,
    });
    if (ok) removeMut.mutate();
  };

  const submitAdvance = () => {
    const err = validateAmount(advanceForm.amount, { label: t('staff.advance') });
    setAdvanceError(err);
    if (!err) advanceMut.mutate();
  };

  if (staffQ.isLoading) {
    return (
      <AppLayout title={t('staff.profile')}>
        <SkeletonList rows={3} />
      </AppLayout>
    );
  }

  if (!staff) {
    return (
      <AppLayout title={t('staff.profile')}>
        <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('staff.notFound')}</p>
          <button onClick={() => navigate('/staff')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('staff.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const look = roleLook(staff.role);
  const circle = 'flex flex-col items-center gap-1 text-[11px] font-semibold';
  const dot = 'w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center active:scale-95 transition-transform';

  return (
    <AppLayout title={t('staff.profile')}>
      <div className="max-w-2xl mx-auto w-full space-y-lg">
        <HeroCard tone="from-violet-700 to-purple-900">
          <BackRow onBack={() => navigate('/staff')} label={t('common.back')}>
            <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${isPaid ? 'bg-success-green' : 'bg-white/15'}`}>{isPaid ? t('common.paid') : t('common.unpaid')}</span>
          </BackRow>
          <div className="flex items-center gap-4 mt-3">
            <span className="w-20 h-20 rounded-3xl bg-white text-violet-700 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined" style={{ fontSize: 36 }}>{look.icon}</span>
            </span>
            <div className="min-w-0">
              <h1 className="font-headline-sm text-headline-sm truncate">{staff.name}</h1>
              <p className="text-xs opacity-80">{valueLabel('staffRole', staff.role)}</p>
              {staff.phone && <p className="text-xs opacity-80" dir="ltr">{formatPhone(staff.phone)}</p>}
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-4">
            {staff.phone ? (
              <a href={`tel:${staff.phone}`} className={circle}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</a>
            ) : <span className={`${circle} opacity-40`}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</span>}
            {staff.phone ? (
              <a href={`https://wa.me/${staff.phone}`} target="_blank" rel="noreferrer" className={circle}><span className={`${dot} !bg-success-green`}><span className="material-symbols-outlined">chat</span></span>{t('common.whatsapp')}</a>
            ) : <span className={`${circle} opacity-40`}><span className={dot}><span className="material-symbols-outlined">chat</span></span>{t('common.whatsapp')}</span>}
            <button onClick={() => setAdvanceModalOpen(true)} className={circle}><span className={dot}><span className="material-symbols-outlined">payments</span></span>{t('staff.advanceShort')}</button>
            <button onClick={handleRemove} className={circle}><span className={dot}><span className="material-symbols-outlined">person_remove</span></span>{t('staff.remove')}</button>
          </div>
        </HeroCard>

        {/* This month's salary */}
        <section className="bg-surface-card rounded-3xl p-md custom-shadow">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-on-surface-variant">{t('staff.monthlySalary')} · {monthName(month)} {year}</p>
              <p className="font-currency-display text-[28px] leading-tight">{formatPKR(staff.salary)}</p>
              {!isPaid && pendingTotal > 0 && (
                <p className="text-xs text-pending-amber font-semibold mt-0.5">{t('staff.netPayout', { amount: formatPKR(netPayout) })}</p>
              )}
            </div>
            {pendingTotal > 0 && (
              <span className="px-3 py-1.5 rounded-full bg-pending-amber/10 text-pending-amber text-[11px] font-semibold shrink-0">
                {t('staff.pendingAdvance', { amount: formatPKR(pendingTotal) })}
              </span>
            )}
          </div>
          {pendingTotal > 0 && !isPaid && <p className="text-xs text-on-surface-variant mt-2">{t('staff.pendingAdvanceHint')}</p>}
          <button
            onClick={isPaid ? handleUndo : () => payMut.mutate()}
            disabled={payMut.isPending || undoMut.isPending}
            className={`w-full mt-3 py-3 rounded-full text-sm font-bold disabled:opacity-60 ${isPaid ? 'bg-surface-container text-on-surface' : 'bg-primary text-on-primary'}`}
          >
            {isPaid ? t('staff.undoPayment') : t('finance.markPaid')}
          </button>
          {isPaid && currentPayment?.paidDate && (
            <p className="text-[11px] text-on-surface-variant text-center mt-2">{t('staff.addedToExpenses', { date: formatDate(currentPayment.paidDate) })}</p>
          )}
        </section>

        <StaffMoneyCard salaries={allPayments} advances={advances} month={month} year={year} />

        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'salary', label: t('staff.salaryHistory'), icon: 'calendar_month' },
            { key: 'advances', label: t('staff.advances'), icon: 'payments' },
          ]}
        />

        <div key={tab} className="animate-[fadeUp_.25s_ease-out]">
          {tab === 'salary' ? (
            allPayments.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant text-center py-lg">{t('staff.noSalary')}</p>
            ) : (
              <ListCard>
                {allPayments.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-md py-3">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${p.paid ? 'bg-success-green/10 text-success-green' : 'bg-error/10 text-error'}`}>
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{p.paid ? 'check_circle' : 'schedule'}</span>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-sm font-semibold">{monthName(p.month)} {p.year}</p>
                      <p className="text-xs text-on-surface-variant">{p.paidDate ? formatDate(p.paidDate) : t('common.pending')}</p>
                    </div>
                    <div className="text-end">
                      <p className="text-body-sm font-bold">{formatPKR(p.amount)}</p>
                      <p className={`text-[11px] font-semibold ${p.paid ? 'text-success-green' : 'text-error'}`}>{p.paid ? t('common.paid') : t('common.unpaid')}</p>
                    </div>
                  </div>
                ))}
              </ListCard>
            )
          ) : (
            <div className="space-y-md">
              <button onClick={() => setAdvanceModalOpen(true)} className="w-full py-3 rounded-full bg-surface-card border border-border-subtle font-semibold text-body-sm flex items-center justify-center gap-2">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
                {t('staff.giveAdvance')}
              </button>
              {advances.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant text-center py-md">{t('staff.noAdvances')}</p>
              ) : (
                <ListCard>
                  {advances.map((a) => (
                    <div key={a.id} className="flex items-center gap-3 px-md py-3">
                      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${a.settled ? 'bg-success-green/10 text-success-green' : 'bg-pending-amber/10 text-pending-amber'}`}>
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>payments</span>
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-body-sm font-semibold">{formatDate(a.dateGiven)}</p>
                        {a.notes && <p className="text-xs text-on-surface-variant truncate">{a.notes}</p>}
                      </div>
                      <div className="text-end">
                        <p className="text-body-sm font-bold">{formatPKR(a.amount)}</p>
                        <p className={`text-[11px] font-semibold ${a.settled ? 'text-success-green' : 'text-pending-amber'}`}>{a.settled ? t('staff.settled') : t('common.pending')}</p>
                      </div>
                    </div>
                  ))}
                </ListCard>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal open={advanceModalOpen} onClose={() => setAdvanceModalOpen(false)} title={t('staff.giveAdvance')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submitAdvance(); }}>
          <p className="text-body-sm text-on-surface-variant mb-3">
            {t('staff.advanceExplain', { name: staff.name })}
          </p>
          <Field label={t('finance.amountRs')} error={advanceError}>
            <MoneyInput value={advanceForm.amount} error={advanceError} onChange={(amount) => setAdvanceForm({ ...advanceForm, amount })} />
          </Field>
          <Field label={t('rooms.notesOptional')}>
            <textarea className={inputClass} rows={2} value={advanceForm.notes} onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })} />
          </Field>
          <button type="submit" disabled={advanceMut.isPending || !advanceForm.amount} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-50">
            {t('staff.giveAdvance')}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
