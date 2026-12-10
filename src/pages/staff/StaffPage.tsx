import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    meta: { successMessage: 'Staff member added' },
  });

  const submit = () => {
    const errs = collectErrors({
      name: validateRequired(form.name, 'Name'),
      salary: validateAmount(form.salary, { label: 'Salary' }),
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
  return s.name.toLowerCase().includes(q) || s.role.toLowerCase().includes(q) || (s.phone ?? '').includes(q);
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
      title="Staff"
  search={search}
  onSearchChange={setSearch}
  searchPlaceholder="Search name, phone…"
      actions={
        <button
          onClick={() => { setErrors({}); setModalOpen(true); }}
          className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Staff
        </button>
      }
    >
      {/* Summary */}
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <p className="text-xs opacity-60 tracking-wide">TOTAL MONTHLY SALARY</p>
        <p className="font-currency-display text-[28px] font-bold mt-1">{formatPKR(totalSalary)}</p>
        <div className="flex items-center justify-between mt-2.5">
          <p className="text-xs opacity-60">{staff.length} active staff members</p>
          <p className="text-xs text-success-green font-semibold">{formatPKR(paidThisMonth)} paid this month</p>
        </div>
      </div>

      {staffQ.isLoading && <p className="text-body-sm text-on-surface-variant">Loading…</p>}
{!staffQ.isLoading && staff.length === 0 && (
  <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
    <p className="text-body-sm text-on-surface-variant">No staff added yet. Add your first staff member above.</p>
  </div>
)}
{!staffQ.isLoading && staff.length > 0 && filteredStaff.length === 0 && (
  <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
    <p className="text-body-sm text-on-surface-variant">No staff match "{search}".</p>
  </div>
)}

<div className="space-y-3">
  {filteredStaff.map((s) => {
          const paid = isPaidThisMonth(s.id);
          return (
            <button
              key={s.id}
              onClick={() => navigate(`/staff/${s.id}`)}
              className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-left hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: '#faf5ff' }}>
                <span className="material-symbols-outlined" style={{ color: '#a855f7', fontSize: 20 }}>person</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-lg text-body-lg truncate">{s.name}</p>
                <p className="text-xs text-on-surface-variant">{s.role}{s.phone ? ` · ${formatPhone(s.phone)}` : ''}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-body-sm font-bold mb-1">{formatPKR(s.salary)}/mo</p>
                <Badge tone={paid ? 'success' : 'error'}>{paid ? 'Paid' : 'Unpaid'}</Badge>
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Staff Member">
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label="Full name" error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Role</label>
            <div className="flex flex-wrap gap-2">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setForm({ ...form, role: r })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${form.role === r ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Monthly salary (Rs)" error={errors.salary}>
              <MoneyInput value={form.salary} error={errors.salary} onChange={(salary) => setForm({ ...form, salary })} />
            </Field>
            <Field label="Phone (optional)" error={errors.phone}>
              <PhoneInput value={form.phone} error={errors.phone} onChange={(phone) => setForm({ ...form, phone })} />
            </Field>
          </div>
          <button type="submit" disabled={createMut.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md">
            Add Member
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
