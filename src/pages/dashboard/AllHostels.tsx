import { useQueries } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { computeIncomeAndPending, getCurrentPeriod } from '../../domain/period';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { getAllRooms } from '../../lib/rooms';
import { formatPKR } from '../../utils/format';

// "All hostels": this month for every hostel side by side, plus the total.
// Tap a hostel to switch to it. Only for owners with more than one hostel.
export default function AllHostels() {
  const { t } = useTranslation();
  const { hostel, hostels, switchHostel } = useAuth();
  const list = hostels.filter((h) => h.status === 'active');
  const period = getCurrentPeriod();

  const results = useQueries({
    queries: list.flatMap((h) => [
      { queryKey: ['students', h.id], queryFn: () => getAllStudents(h.id) },
      { queryKey: ['payments-all', h.id], queryFn: () => getAllPayments(h.id) },
      { queryKey: ['rooms', h.id], queryFn: () => getAllRooms(h.id) },
    ]),
  });
  if (list.length < 2) return null;

  const rows = list.map((h, i) => {
    const students = (results[i * 3].data as Awaited<ReturnType<typeof getAllStudents>>) ?? [];
    const payments = (results[i * 3 + 1].data as Awaited<ReturnType<typeof getAllPayments>>) ?? [];
    const rooms = (results[i * 3 + 2].data as Awaited<ReturnType<typeof getAllRooms>>) ?? [];
    const { rentIncome, pendingAmount } = computeIncomeAndPending(students, payments, [], period);
    const beds = rooms.reduce((s, r) => s + r.beds, 0);
    const taken = students.filter((s) => s.active).length;
    return { h, rentIncome, pendingAmount, beds, taken };
  });
  const total = rows.reduce((a, r) => ({ c: a.c + r.rentIncome, p: a.p + r.pendingAmount, b: a.b + r.beds, t: a.t + r.taken }), { c: 0, p: 0, b: 0, t: 0 });

  return (
    <section>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-widest mb-2">{t('hostels.allTitle')}</p>
      <div className="bg-surface-card rounded-2xl custom-shadow divide-y divide-border-subtle overflow-hidden">
        {rows.map((r) => (
          <button
            key={r.h.id}
            onClick={() => switchHostel(r.h.id)}
            className={`w-full grid grid-cols-[1fr_auto] gap-x-3 px-md py-3 text-start hover:bg-surface-container-low ${r.h.id === hostel?.id ? 'bg-surface-container-low' : ''}`}
          >
            <span className="min-w-0">
              <span className="block text-body-sm font-semibold truncate">{r.h.name}</span>
              <span className="block text-xs text-on-surface-variant">{t('hostels.bedsTaken', { taken: r.taken, beds: r.beds })}</span>
            </span>
            <span className="text-end">
              <span className="block text-body-sm font-semibold text-success-green">{formatPKR(r.rentIncome)}</span>
              <span className={`block text-xs ${r.pendingAmount > 0 ? 'text-pending-amber' : 'text-on-surface-variant'}`}>{t('hostels.pending', { amount: formatPKR(r.pendingAmount) })}</span>
            </span>
          </button>
        ))}
        <div className="grid grid-cols-[1fr_auto] gap-x-3 px-md py-3 bg-surface-container-low">
          <span>
            <span className="block text-body-sm font-bold">{t('hostels.total')}</span>
            <span className="block text-xs text-on-surface-variant">{t('hostels.bedsTaken', { taken: total.t, beds: total.b })}</span>
          </span>
          <span className="text-end">
            <span className="block text-body-sm font-bold">{formatPKR(total.c)}</span>
            <span className="block text-xs text-on-surface-variant">{t('hostels.pending', { amount: formatPKR(total.p) })}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
