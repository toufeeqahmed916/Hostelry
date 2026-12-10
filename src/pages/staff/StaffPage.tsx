import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Field, inputCls } from '../../components/ui/Field';
import Ring from '../../components/ui/Ring';
import { Chips, Fab, HeroCard, HeroTile, ListCard, TopAdd } from '../../components/ui/kit';
import { MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { collectErrors, formatPhone, normalizePhone, validateAmount, validatePhone, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createStaff, getAllStaff, getSalaryPayments } from '../../lib/staff';
import { formatPKR } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';
import { useLocation } from 'react-router-dom';

const ROLES = ['Warden', 'Guard', 'Cleaner', 'Cook', 'Manager'];
export const ROLE_LOOK: Record<string, { icon: string; tone: string }> = {
  Warden: { icon: 'shield_person', tone: 'bg-violet-500/10 text-violet-600' },
  Guard: { icon: 'security', tone: 'bg-sky-500/10 text-sky-600' },
  Cleaner: { icon: 'cleaning_services', tone: 'bg-emerald-500/10 text-emerald-600' },
  Cook: { icon: 'skillet', tone: 'bg-orange-500/10 text-orange-600' },
  Manager: { icon: 'manage_accounts', tone: 'bg-indigo-500/10 text-indigo-600' },
};
export const roleLook = (role: string) => ROLE_LOOK[role] ?? { icon: 'person', tone: 'bg-zinc-500/10 text-zinc-600' };
type PayFilter = 'all' | 'paid' | 'unpaid';
const emptyForm = { name: '', role: 'Warden', salary: 0, phone: '', active: true };

export default function StaffPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState<PayFilter>('all');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'salary' | 'phone', string>>>({});
  const { month, year } = getCurrentPeriod();

  const staffQ = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId) });
  const salaryQ = useQuery({ queryKey: ['salary-payments', hostelId], queryFn: () => getSalaryPayments(hostelId) });
  const staff = staffQ.data ?? [];
  const salaryPayments = salaryQ.data ?? [];

  const createMut = useMutation({
    mutationFn: () => createStaff(hostelId, { ...form, name: form.name.trim(), phone: normalizePhone(form.phone) || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff', hostelId] }); setModalOpen(false); setForm(emptyForm); },
    meta: { successMessage: t('staff.added') },
  });

  const submit = () => {
    const errs = collectErrors({
      name: validateRequired(form.name, t('common.name')),
      salary: validateAmount(form.salary, { label: t('staff.salary') }),
      phone: validatePhone(form.phone),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) createMut.mutate();
  };

  const isPaidThisMonth = (staffId: string) => salaryPayments.some((sp) => sp.staffId === staffId && sp.month === month && sp.year === year && sp.paid);

  const totalSalary = staff.reduce((s, st) => s + st.salary, 0);
const paidThisMonth = staff.filter((s) => isPaidThisMonth(s.id)).reduce((s, st) => s + st.salary, 0);
const filteredStaff = staff.filter((s) => {
  if (payFilter !== 'all' && isPaidThisMonth(s.id) !== (payFilter === 'paid')) return false;
  if (!search.trim()) return true;
  const q = search.trim().toLowerCase();
  return s.name.toLowerCase().includes(q) || s.role.toLowerCase().includes(q) || valueLabel('staffRole', s.role).includes(q) || (s.phone ?? '').includes(q);
});

const location = useLocation();

useEffect(() => {
  if ((location.state as any)?.openAdd) {
    setModalOpen(true);
    window.history.replaceState({}, '');
  }
}, [location.state]);

  return (
    <AppLayout
      title={t('nav.staff')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('staff.searchPlaceholder')}
      actions={<TopAdd label={t('common.add')} onClick={() => { setErrors({}); setModalOpen(true); }} />}
    >
      {/* Summary: how much of this month's salary is paid */}
      <HeroCard tone="from-violet-700 to-purple-900">
        <div className="flex items-center gap-4">
          <Ring pct={totalSalary ? Math.round((paidThisMonth / totalSalary) * 100) : 0} size={76} stroke={8}>
            <span className="font-bold text-body-md leading-none">{totalSalary ? Math.round((paidThisMonth / totalSalary) * 100) : 0}%</span>
            <span className="text-[9px] opacity-75 mt-0.5">{t('finance.paidShort')}</span>
          </Ring>
          <div className="min-w-0">
            <p className="text-xs opacity-75">{t('staff.totalMonthly')}</p>
            <p className="font-currency-display text-[28px] leading-tight truncate">{formatPKR(totalSalary)}</p>
            <p className="text-xs opacity-75">{t('staff.activeCount', { count: staff.length })}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <HeroTile icon="check_circle" tone="text-emerald-300" value={formatPKR(paidThisMonth)} label={t('staff.paidShort')} />
          <HeroTile icon="hourglass_top" tone="text-amber-300" value={formatPKR(totalSalary - paidThisMonth)} label={t('staff.leftToPay')} />
        </div>
      </HeroCard>

      {staff.length > 0 && (
        <Chips
          value={payFilter}
          onChange={setPayFilter}
          options={(['all', 'paid', 'unpaid'] as PayFilter[]).map((k) => ({
            key: k,
            label: t(`common.${k}`),
            count: k === 'all' ? staff.length : staff.filter((x) => isPaidThisMonth(x.id) === (k === 'paid')).length,
          }))}
        />
      )}

      {staffQ.isLoading && <SkeletonList rows={3} />}
      {!staffQ.isLoading && staff.length === 0 && (
        <EmptyState
          icon="badge"
          title={t('staff.emptyTitle')}
          message={t('staff.emptyMessage')}
          action={<EmptyAction label={t('dashboard.addStaff')} onClick={() => { setErrors({}); setModalOpen(true); }} />}
        />
      )}
      {!staffQ.isLoading && staff.length > 0 && filteredStaff.length === 0 && <EmptyState icon="search_off" title={t('staff.noMatch', { search })} />}

      {filteredStaff.length > 0 && (
        <ListCard>
          {filteredStaff.map((s) => {
            const paid = isPaidThisMonth(s.id);
            const look = roleLook(s.role);
            return (
              <button key={s.id} onClick={() => navigate(`/staff/${s.id}`)} className="w-full flex items-center gap-3 px-md py-3 text-start hover:bg-surface-container-low">
                <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${look.tone}`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{look.icon}</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body-md font-bold truncate">{s.name}</span>
                  <span className="block text-xs text-on-surface-variant truncate">{valueLabel('staffRole', s.role)}{s.phone ? ` · ${formatPhone(s.phone)}` : ''}</span>
                </span>
                <span className="text-end shrink-0">
                  <span className="block text-body-sm font-bold">{formatPKR(s.salary)}</span>
                  <span className={`block text-[11px] font-semibold ${paid ? 'text-success-green' : 'text-error'}`}>{paid ? t('common.paid') : t('common.unpaid')}</span>
                </span>
              </button>
            );
          })}
        </ListCard>
      )}

      <Fab icon="person_add" label={t('dashboard.addStaff')} onClick={() => { setErrors({}); setModalOpen(true); }} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('dashboard.addStaff')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('tenants.fullName')} error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('staff.role')}</label>
            <div className="grid grid-cols-5 gap-1.5">
              {ROLES.map((r) => {
                const look = roleLook(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm({ ...form, role: r })}
                    className={`rounded-2xl py-2 flex flex-col items-center gap-1 border-2 transition-colors ${form.role === r ? 'border-on-surface bg-surface-container' : 'border-transparent'}`}
                  >
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${look.tone}`}>
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{look.icon}</span>
                    </span>
                    <span className="text-[10px] font-semibold truncate max-w-full">{valueLabel('staffRole', r)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('staff.monthlySalaryRs')} error={errors.salary}>
              <MoneyInput value={form.salary} error={errors.salary} onChange={(salary) => setForm({ ...form, salary })} />
            </Field>
            <Field label={t('welcome.phoneOptional')} error={errors.phone}>
              <PhoneInput value={form.phone} error={errors.phone} onChange={(phone) => setForm({ ...form, phone })} />
            </Field>
          </div>
          <button type="submit" disabled={createMut.isPending} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-60">
            {t('dashboard.addStaff')}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
