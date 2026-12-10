import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputClass } from '../../components/ui/Field';
import { MoneyInput } from '../../components/ui/inputs';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { formatPhone, validateAmount } from '../../domain/validation';
import { computeSalaryPayout } from '../../domain/salary';
import { useAuth } from '../../contexts/AuthContext';
import { deleteStaffMember, getAdvancesByStaff, getAllStaff, getSalaryPayments, giveAdvance, paySalary, unmarkSalaryPaid } from '../../lib/staff';
import { formatPKR, getInitials, monthName } from '../../utils/format';
import { getCurrentPeriod } from '../../domain/period';

export default function StaffDetailPage() {
  const { staffId } = useParams<{ staffId: string }>();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  const { month, year } = getCurrentPeriod();
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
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
    meta: { successMessage: 'Salary marked paid' },
  });
  const undoMut = useMutation({
    mutationFn: () => unmarkSalaryPaid(currentPayment!.id, currentPayment!.expenseId ?? null, hostelId, staff!.id, currentPayment!.paidDate ?? null),
    onSuccess: invalidate,
    meta: { successMessage: 'Salary payment undone' },
  });
  const advanceMut = useMutation({
    mutationFn: () => giveAdvance(hostelId, staff!.id, staff!.name, advanceForm.amount, advanceForm.notes || undefined),
    onSuccess: () => { invalidate(); setAdvanceModalOpen(false); setAdvanceForm({ amount: 0, notes: '' }); },
    meta: { successMessage: 'Advance recorded' },
  });
  const removeMut = useMutation({
    mutationFn: () => deleteStaffMember(staff!.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['staff', hostelId] }); navigate('/staff'); },
    meta: { successMessage: 'Staff member removed' },
  });

  const handleUndo = async () => {
    const ok = await confirm({
      title: 'Undo this salary payment?',
      message: 'This removes the payment and its expense record, and un-settles any advances that were deducted.',
      confirmLabel: 'Undo payment',
      danger: true,
    });
    if (ok) undoMut.mutate();
  };
  const handleRemove = async () => {
    const ok = await confirm({
      title: `Remove ${staff?.name} from staff?`,
      message: 'Their salary and advance history is kept. This only takes them off the active list.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (ok) removeMut.mutate();
  };

  const submitAdvance = () => {
    const err = validateAmount(advanceForm.amount, { label: 'Advance' });
    setAdvanceError(err);
    if (!err) advanceMut.mutate();
  };

  if (staffQ.isLoading) {
    return (
      <AppLayout title="Staff Profile">
        <p className="text-body-sm text-on-surface-variant">Loading…</p>
      </AppLayout>
    );
  }

  if (!staff) {
    return (
      <AppLayout title="Staff Profile">
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">This staff member wasn't found (they may have been removed).</p>
          <button onClick={() => navigate('/staff')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">Back to Staff</button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Staff Profile">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/staff')} className="p-2 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="font-headline-md text-headline-md">Staff Profile</h1>
      </div>

      {/* Profile card */}
      <div className="bg-surface-card rounded-2xl p-lg custom-shadow flex flex-col items-center text-center">
        <div className="rounded-full flex items-center justify-center text-white text-2xl font-bold mb-3" style={{ backgroundColor: '#a855f7', width: 72, height: 72 }}>
          {getInitials(staff.name)}
        </div>
        <p className="font-headline-sm text-headline-sm">{staff.name}</p>
        <span className="mt-2 px-3 py-1 bg-surface-container rounded-full text-xs font-semibold text-on-surface-variant">{staff.role}</span>
        {staff.phone && <p className="text-xs text-on-surface-variant mt-2">{formatPhone(staff.phone)}</p>}
      </div>

      {pendingTotal > 0 && (
        <div className="bg-[#fffbeb] border border-[#fde68a] rounded-2xl p-md flex items-center gap-3">
          <span className="material-symbols-outlined" style={{ color: '#d97706', fontSize: 22 }}>account_balance_wallet</span>
          <div className="flex-1">
            <p className="text-body-sm font-bold" style={{ color: '#92400e' }}>{formatPKR(pendingTotal)} pending advance</p>
            <p className="text-xs text-on-surface-variant">Will be deducted automatically from the next salary payment</p>
          </div>
        </div>
      )}

      {/* Salary card */}
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-xs opacity-60">Monthly Salary</p>
            <p className="font-currency-display text-[32px] font-bold mt-0.5">{formatPKR(staff.salary)}</p>
            <p className="text-xs opacity-60 mt-1">{monthName(month)} {year}</p>
            {!isPaid && pendingTotal > 0 && (
              <p className="text-xs mt-1" style={{ color: '#fde68a' }}>Net payout after advance: {formatPKR(netPayout)}</p>
            )}
          </div>
          <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${isPaid ? 'bg-success-green' : 'bg-error'}`}>{isPaid ? 'PAID' : 'UNPAID'}</span>
        </div>
        <button
          onClick={isPaid ? handleUndo : () => payMut.mutate()}
          disabled={payMut.isPending || undoMut.isPending}
          className={`w-full py-3.5 rounded-2xl font-label-md text-label-md ${isPaid ? 'border border-white/30 text-on-primary' : 'bg-white text-primary'}`}
        >
          {isPaid ? 'Undo Payment' : 'Mark as Paid'}
        </button>
        {isPaid && currentPayment?.paidDate && (
          <p className="text-[10px] opacity-60 text-center mt-2">Automatically added to Expenses on {currentPayment.paidDate}</p>
        )}
      </div>

      <button
        onClick={() => setAdvanceModalOpen(true)}
        className="w-full py-3.5 bg-surface-card border border-border-subtle rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2"
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>payments</span>
        Give Advance (Peshgi)
      </button>

      {/* Advance history */}
      {advances.length > 0 && (
        <div>
          <h3 className="font-headline-sm text-headline-sm mb-3">Advances</h3>
          <div className="space-y-2">
            {advances.map((a) => (
              <div key={a.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center justify-between">
                <div>
                  <p className="text-body-sm font-semibold">{a.dateGiven}</p>
                  {a.notes && <p className="text-xs text-on-surface-variant">{a.notes}</p>}
                </div>
                <div className="text-right">
                  <p className="text-body-sm font-bold mb-1">{formatPKR(a.amount)}</p>
                  <Badge tone={a.settled ? 'success' : 'amber'}>{a.settled ? 'Settled' : 'Pending'}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Salary history */}
      <div>
        <h3 className="font-headline-sm text-headline-sm mb-3">Salary History</h3>
        {allPayments.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant text-center py-4">No salary records yet.</p>
        ) : (
          <div className="space-y-2">
            {allPayments.map((p) => (
              <div key={p.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>payments</span>
                  </div>
                  <div>
                    <p className="text-body-sm font-semibold">{monthName(p.month)} {p.year}</p>
                    <p className="text-xs text-on-surface-variant">{p.paidDate ?? 'Pending'}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-body-sm font-bold mb-1">{formatPKR(p.amount)}</p>
                  <Badge tone={p.paid ? 'success' : 'error'}>{p.paid ? 'Paid' : 'Unpaid'}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger zone */}
      <button onClick={handleRemove} className="w-full py-3.5 bg-error-container text-on-error-container rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>person_remove</span>
        Remove Staff Member
      </button>

      <Modal open={advanceModalOpen} onClose={() => setAdvanceModalOpen(false)} title="Give Advance (Peshgi)">
        <form noValidate onSubmit={(e) => { e.preventDefault(); submitAdvance(); }}>
          <p className="text-body-sm text-on-surface-variant mb-3">
            This is recorded as an expense right away, and automatically deducted from {staff.name}'s next salary payment.
          </p>
          <Field label="Amount (Rs)" error={advanceError}>
            <MoneyInput value={advanceForm.amount} error={advanceError} onChange={(amount) => setAdvanceForm({ ...advanceForm, amount })} />
          </Field>
          <Field label="Notes (optional)">
            <textarea className={inputClass} rows={2} value={advanceForm.notes} onChange={(e) => setAdvanceForm({ ...advanceForm, notes: e.target.value })} />
          </Field>
          <button type="submit" disabled={advanceMut.isPending || !advanceForm.amount} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50">
            Give Advance
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
