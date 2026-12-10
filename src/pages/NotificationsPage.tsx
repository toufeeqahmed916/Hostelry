import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import AppLayout from '../components/layout/AppLayout';
import { useAuth } from '../contexts/AuthContext';
import { getAllGuests } from '../lib/guests';
import { getAllPayments } from '../lib/payments';
import { getAllStaff, getSalaryPayments } from '../lib/staff';
import { getAllStudents } from '../lib/tenants';
import { formatPKR } from '../utils/format';
import { getDaysRemaining } from '../utils/dates';
import { getCurrentPeriod } from '../domain/period';
import { isDueYet } from '../domain/rentCycle';

export default function NotificationsPage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const navigate = useNavigate();
  const { month, year } = getCurrentPeriod();

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const staffQ = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId) });
  const salaryQ = useQuery({ queryKey: ['salary-payments', hostelId], queryFn: () => getSalaryPayments(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const students = studentsQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const staff = staffQ.data ?? [];
  const salaryPayments = salaryQ.data ?? [];
  const guests = guestsQ.data ?? [];

  const unpaidStudents = students
    .filter((s) => s.active)
    .map((s) => ({ student: s, payment: payments.find((p) => p.studentId === s.id && p.month === month && p.year === year) }))
    .filter(({ student, payment }) => !payment?.paid && isDueYet(student.joinDate, month, year));

  const unpaidStaff = staff.filter((s) => !salaryPayments.some((sp) => sp.staffId === s.id && sp.month === month && sp.year === year && sp.paid));

  const guestAlerts = guests
    .filter((g) => g.active)
    .map((g) => ({ guest: g, daysLeft: getDaysRemaining(g.checkOutDate) }))
    .filter(({ daysLeft }) => daysLeft <= 1);

  const isLoading = studentsQ.isLoading || paymentsQ.isLoading || staffQ.isLoading || salaryQ.isLoading || guestsQ.isLoading;
  const totalAlerts = unpaidStudents.length + unpaidStaff.length + guestAlerts.length;

  return (
    <AppLayout title="Notifications">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="font-headline-md text-headline-md">Notifications</h1>
      </div>

      {isLoading && <p className="text-body-sm text-on-surface-variant">Loading…</p>}

      {!isLoading && totalAlerts === 0 && (
        <div className="flex flex-col items-center py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-[#f0fdf4] flex items-center justify-center mb-3">
            <span className="material-symbols-outlined" style={{ color: '#16a34a', fontSize: 28 }}>check_circle</span>
          </div>
          <p className="text-body-lg font-semibold">All Clear!</p>
          <p className="text-body-sm text-on-surface-variant mt-1">No pending rent, salaries, or guest checkouts right now.</p>
        </div>
      )}

      {guestAlerts.length > 0 && (
        <Section title="Guest Checkouts" color="#0891b2">
          {guestAlerts.map(({ guest, daysLeft }) => (
            <Row
              key={guest.id}
              onClick={() => navigate(`/guests/${guest.id}`)}
              icon="bed"
              iconBg="#ecfeff"
              iconColor="#0891b2"
              title={guest.name}
              subtitle={daysLeft < 0 ? `Overdue by ${Math.abs(daysLeft)} day${Math.abs(daysLeft) > 1 ? 's' : ''}` : daysLeft === 0 ? 'Checkout is today' : 'Checkout is tomorrow'}
              tone={daysLeft < 0 ? 'error' : 'amber'}
            />
          ))}
        </Section>
      )}

      {unpaidStudents.length > 0 && (
        <Section title={`Unpaid Rent`} color="#ef4444">
          {unpaidStudents.map(({ student, payment }) => (
            <Row
              key={student.id}
              onClick={() => navigate('/students')}
              icon="person"
              iconBg="#fef2f2"
              iconColor="#ef4444"
              title={student.name}
              subtitle={`${student.roomName ?? '–'} · ${student.bed}`}
              amount={payment?.amount ?? student.rent}
            />
          ))}
        </Section>
      )}

      {unpaidStaff.length > 0 && (
        <Section title={`Unpaid Salaries`} color="#a855f7">
          {unpaidStaff.map((s) => (
            <Row
              key={s.id}
              onClick={() => navigate(`/staff/${s.id}`)}
              icon="badge"
              iconBg="#faf5ff"
              iconColor="#a855f7"
              title={s.name}
              subtitle={s.role}
              amount={s.salary}
            />
          ))}
        </Section>
      )}
    </AppLayout>
  );
}

function Section({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="w-1 h-4 rounded" style={{ backgroundColor: color }} />
        <span className="text-xs font-bold text-on-surface-variant tracking-wide">{title.toUpperCase()}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Row({
  onClick, icon, iconBg, iconColor, title, subtitle, amount, tone,
}: {
  onClick: () => void; icon: string; iconBg: string; iconColor: string; title: string; subtitle: string; amount?: number; tone?: 'error' | 'amber';
}) {
  return (
    <button onClick={onClick} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-left">
      <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: iconBg }}>
        <span className="material-symbols-outlined" style={{ color: iconColor, fontSize: 18 }}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-body-sm font-bold truncate">{title}</p>
        <p className={`text-xs truncate ${tone === 'error' ? 'text-error-red font-semibold' : tone === 'amber' ? 'text-pending-amber font-semibold' : 'text-on-surface-variant'}`}>{subtitle}</p>
      </div>
      {amount != null && <span className="font-bold text-body-sm shrink-0">{formatPKR(amount)}</span>}
    </button>
  );
}