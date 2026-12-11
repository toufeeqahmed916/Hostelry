import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonList } from '../components/ui/Skeleton';
import { valueLabel } from '../i18n/labels';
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
import PushCard from './notifications/PushCard';
import RecentAlerts from './notifications/RecentAlerts';

export default function NotificationsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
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
    <AppLayout title={t('nav.notifications')}>
      {/* How many things need you today */}
      {!isLoading && totalAlerts > 0 && (
        <div className="grid grid-cols-3 gap-card-gap">
          {[
            { n: unpaidStudents.length, label: t('notifications.unpaidRent'), icon: 'person', tone: 'from-rose-500 to-red-600' },
            { n: unpaidStaff.length, label: t('notifications.unpaidSalaries'), icon: 'badge', tone: 'from-violet-500 to-purple-600' },
            { n: guestAlerts.length, label: t('notifications.guestCheckouts'), icon: 'bed', tone: 'from-sky-500 to-blue-600' },
          ].map((c) => (
            <div key={c.icon} className="bg-surface-card rounded-3xl p-3 custom-shadow">
              <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${c.tone} text-white flex items-center justify-center`}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{c.icon}</span>
              </span>
              <p className="font-bold text-[22px] leading-tight mt-1.5">{c.n}</p>
              <p className="text-[11px] text-on-surface-variant leading-tight line-clamp-2">{c.label}</p>
            </div>
          ))}
        </div>
      )}

      <PushCard />
      <RecentAlerts />

      {isLoading && <SkeletonList rows={4} />}

      {!isLoading && totalAlerts === 0 && (
        <EmptyState icon="check_circle" title={t('notifications.allClear')} message={t('notifications.allClearMessage')} />
      )}

      {guestAlerts.length > 0 && (
        <Section title={t('notifications.guestCheckouts')} color="rgb(var(--c-accent-cyan))">
          {guestAlerts.map(({ guest, daysLeft }) => (
            <Row
              key={guest.id}
              onClick={() => navigate(`/guests/${guest.id}`)}
              icon="bed"
              iconBg="rgb(var(--c-tint-cyan))"
              iconColor="rgb(var(--c-accent-cyan))"
              title={guest.name}
              subtitle={daysLeft < 0 ? t('notifications.overdueBy', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('notifications.checkoutToday') : t('notifications.checkoutTomorrow')}
              tone={daysLeft < 0 ? 'error' : 'amber'}
            />
          ))}
        </Section>
      )}

      {unpaidStudents.length > 0 && (
        <Section title={t('notifications.unpaidRent')} color="rgb(var(--c-accent-red))">
          {unpaidStudents.map(({ student, payment }) => (
            <Row
              key={student.id}
              onClick={() => navigate(`/students/${student.id}`)}
              icon="person"
              iconBg="rgb(var(--c-tint-red))"
              iconColor="rgb(var(--c-accent-red))"
              title={student.name}
              subtitle={[student.roomName, student.bed].filter(Boolean).join(' · ')}
              amount={payment?.amount ?? student.rent}
            />
          ))}
        </Section>
      )}

      {unpaidStaff.length > 0 && (
        <Section title={t('notifications.unpaidSalaries')} color="rgb(var(--c-accent-purple))">
          {unpaidStaff.map((s) => (
            <Row
              key={s.id}
              onClick={() => navigate(`/staff/${s.id}`)}
              icon="badge"
              iconBg="rgb(var(--c-tint-purple))"
              iconColor="rgb(var(--c-accent-purple))"
              title={s.name}
              subtitle={valueLabel('staffRole', s.role)}
              amount={s.salary}
            />
          ))}
        </Section>
      )}
    </AppLayout>
  );
}

// One group of alerts in one card, with a coloured header and a count.
function Section({ title, color, children }: { title: string; color: string; children: React.ReactNode }) {
  const count = Array.isArray(children) ? children.length : 1;
  return (
    <section className="bg-surface-card rounded-3xl custom-shadow overflow-hidden animate-[fadeUp_.3s_ease-out]">
      <div className="flex items-center gap-2 px-md pt-md pb-2">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-body-sm font-bold flex-1">{title}</span>
        <span className="min-w-[24px] h-6 px-2 rounded-full text-[11px] font-bold flex items-center justify-center text-white" style={{ backgroundColor: color }}>{count}</span>
      </div>
      <div className="divide-y divide-border-subtle">{children}</div>
    </section>
  );
}

function Row({
  onClick, icon, iconBg, iconColor, title, subtitle, amount, tone,
}: {
  onClick: () => void; icon: string; iconBg: string; iconColor: string; title: string; subtitle: string; amount?: number; tone?: 'error' | 'amber';
}) {
  return (
    <button onClick={onClick} className="w-full px-md py-3 flex items-center gap-3 text-start hover:bg-surface-container-low">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: iconBg }}>
        <span className="material-symbols-outlined" style={{ color: iconColor, fontSize: 20 }}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-body-sm font-bold truncate">{title}</p>
        <p className={`text-xs truncate ${tone === 'error' ? 'text-error font-semibold' : tone === 'amber' ? 'text-pending-amber font-semibold' : 'text-on-surface-variant'}`}>{subtitle}</p>
      </div>
      {amount != null && <span className="font-bold text-body-sm shrink-0">{formatPKR(amount)}</span>}
      <span className="material-symbols-outlined text-outline-variant rtl-flip shrink-0" style={{ fontSize: 18 }}>chevron_right</span>
    </button>
  );
}
