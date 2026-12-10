import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputCls } from '../../components/ui/Field';
import { MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { collectErrors, formatPhone, normalizePhone, validateAmount, validatePhone, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createStaff, getAllStaff, getSalaryPayments } from '../../lib/staff';
import { formatPKR } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';
import { useLocation } from 'react-router-dom';

const ROLES = ['Warden', 'Guard', 'Cleaner', 'Cook', 'Manager'];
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
      actions={
        <button
          onClick={() => { setErrors({}); setModalOpen(true); }}
          className="px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('common.add')}
        </button>
      }
    >
      {/* Summary */}
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <p className="text-xs opacity-60 tracking-wide">{t('staff.totalMonthly')}</p>
        <p className="font-currency-display text-[28px] font-bold mt-1">{formatPKR(totalSalary)}</p>
        <div className="flex items-center justify-between mt-2.5">
          <p className="text-xs opacity-60">{t('staff.activeCount', { count: staff.length })}</p>
          <p className="text-xs text-success-green font-semibold">{t('staff.paidThisMonth', { amount: formatPKR(paidThisMonth) })}</p>
        </div>
      </div>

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

<div className="space-y-3">
  {filteredStaff.map((s) => {
          const paid = isPaidThisMonth(s.id);
          return (
            <button
              key={s.id}
              onClick={() => navigate(`/staff/${s.id}`)}
              className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-start hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: 'rgb(var(--c-tint-purple))' }}>
                <span className="material-symbols-outlined" style={{ color: 'rgb(var(--c-accent-purple))', fontSize: 20 }}>person</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-lg text-body-lg truncate">{s.name}</p>
                <p className="text-xs text-on-surface-variant">{valueLabel('staffRole', s.role)}{s.phone ? ` · ${formatPhone(s.phone)}` : ''}</p>
              </div>
              <div className="text-end shrink-0">
                <p className="text-body-sm font-bold mb-1">{t('tenants.perMonth', { amount: formatPKR(s.salary) })}</p>
                <Badge tone={paid ? 'success' : 'error'}>{paid ? t('common.paid') : t('common.unpaid')}</Badge>
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('dashboard.addStaff')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('tenants.fullName')} error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('staff.role')}</label>
            <div className="flex flex-wrap gap-2">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setForm({ ...form, role: r })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${form.role === r ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`}
                >
                  {valueLabel('staffRole', r)}
                </button>
              ))}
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
          <button type="submit" disabled={createMut.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md">
            {t('dashboard.addStaff')}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
