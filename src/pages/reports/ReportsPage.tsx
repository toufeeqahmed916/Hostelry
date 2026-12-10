import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../i18n/labels';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import AppLayout from '../../components/layout/AppLayout';
import { StatCard } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { getAllExpenses } from '../../lib/expenses';
import { getAllGuests } from '../../lib/guests';
import { getAllPayments } from '../../lib/payments';
import { getAllStudents } from '../../lib/tenants';
import { getExpenseBreakdown, getRevenueTrend } from '../../lib/reports';
import { formatPKR } from '../../utils/format';

export default function ReportsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;

  const trendQ = useQuery({ queryKey: ['revenue-trend', hostelId], queryFn: () => getRevenueTrend(hostelId, 6) });
  const breakdownQ = useQuery({ queryKey: ['expense-breakdown', hostelId], queryFn: () => getExpenseBreakdown(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const expensesQ = useQuery({ queryKey: ['expenses', hostelId], queryFn: () => getAllExpenses(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const trend = trendQ.data ?? [];
  const breakdown = breakdownQ.data ?? [];
  const payments = paymentsQ.data ?? [];
  const expenses = expensesQ.data ?? [];
  const students = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];

  // Partial payments count toward collected, and only the remaining balance counts as pending —
  // same as the mobile app.
  const lifetimeCollected = payments.reduce((s, p) => s + (p.paidAmount ?? (p.paid ? p.amount : 0)), 0) + guests.reduce((s, g) => s + g.totalAmount, 0);
  const lifetimePending = payments.filter((p) => !p.paid).reduce((s, p) => s + (p.amount - (p.paidAmount ?? 0)), 0);
  const lifetimeExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const unpaidStudents = students.filter((s) => s.active && payments.some((p) => p.studentId === s.id && !p.paid));

  const handleExportCsv = () => {
    const rows = [
      [t('rooms.tenant'), t('common.room'), t('reports.month'), t('reports.year'), t('common.amount'), t('common.status'), t('reports.paidDate')],
      ...payments.map((p) => [p.studentName ?? '', '', String(p.month), String(p.year), String(p.amount), p.paid ? t('common.paid') : t('common.unpaid'), p.paidDate ?? '']),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    // The BOM makes Excel open Urdu names correctly.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rent-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <AppLayout title={t('nav.reports')}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-md">
        <button
          onClick={handleExportCsv}
          className="px-5 py-2.5 bg-primary text-on-primary rounded-full font-label-md text-label-md flex items-center gap-2 w-fit"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>
          {t('reports.export')}
        </button>
      </div>

      <section className="flex flex-wrap gap-card-gap">
        <StatCard label={t('reports.lifetimeCollected')} value={formatPKR(lifetimeCollected)} icon="payments" accent="text-success-green" />
        <StatCard label={t('reports.lifetimePending')} value={formatPKR(lifetimePending)} icon="hourglass_top" accent="text-pending-amber" />
        <StatCard label={t('reports.lifetimeExpenses')} value={formatPKR(lifetimeExpenses)} icon="receipt_long" accent="text-error-red" />
        <StatCard label={t('reports.tenantsUnpaid')} value={String(unpaidStudents.length)} icon="person_alert" />
      </section>

      <section className="bg-surface-card rounded-xl p-md custom-shadow">
        <h3 className="font-headline-sm text-headline-sm mb-4">{t('reports.trendTitle')}</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} barGap={4}>
              <CartesianGrid vertical={false} stroke="rgb(var(--c-border-subtle))" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'rgb(var(--c-on-surface-variant))' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'rgb(var(--c-on-surface-variant))' }} width={40} />
              <Tooltip formatter={(v: number) => formatPKR(v)} cursor={{ fill: 'rgb(var(--c-surface-container))' }} />
              <Bar dataKey="collected" name={t('finance.collected')} fill="rgb(var(--c-primary))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" name={t('dashboard.expenses')} fill="rgb(var(--c-accent-red))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-md">
        <div className="bg-surface-card rounded-xl p-md custom-shadow">
          <h3 className="font-headline-sm text-headline-sm mb-3">{t('reports.breakdown')}</h3>
          {breakdown.length === 0 && <p className="text-body-sm text-on-surface-variant">{t('reports.noExpenses')}</p>}
          <ul className="divide-y divide-border-subtle">
            {breakdown.map((b) => (
              <li key={b.category} className="flex items-center justify-between py-2.5">
                <span className="text-body-sm">{valueLabel('expenseCategory', b.category)}</span>
                <span className="font-semibold text-body-sm text-error-red">{formatPKR(b.amount)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-surface-card rounded-xl p-md custom-shadow">
          <h3 className="font-headline-sm text-headline-sm mb-3">{t('reports.unpaidTitle')}</h3>
          {unpaidStudents.length === 0 && <p className="text-body-sm text-on-surface-variant">{t('reports.allPaid')}</p>}
          <ul className="divide-y divide-border-subtle">
            {unpaidStudents.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-body-sm font-medium">{s.name}</p>
                  <p className="text-xs text-on-surface-variant">{[s.roomName, t('tenants.bedLabel', { bed: s.bed })].filter(Boolean).join(' · ')}</p>
                </div>
                <span className="font-semibold text-body-sm">{formatPKR(s.rent)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </AppLayout>
  );
}