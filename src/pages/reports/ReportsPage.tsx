import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../i18n/labels';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import AppLayout from '../../components/layout/AppLayout';
import { HeroCard, HeroTile, ListCard, Segmented } from '../../components/ui/kit';
import { categoryLook } from '../finance/categoryLook';
import { useAuth } from '../../contexts/AuthContext';
import { getAllExpenses } from '../../lib/expenses';
import { getAllGuests } from '../../lib/guests';
import { getAllPayments } from '../../lib/payments';
import { getAllStudents } from '../../lib/tenants';
import { getExpenseBreakdown, getRevenueTrend } from '../../lib/reports';
import { formatPKR, getInitials } from '../../utils/format';
import { bedShort } from '../../utils/beds';

// Reports: totals since the start, a 6-month chart, then expenses by type or who has not paid.
export default function ReportsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const [tab, setTab] = useState<'expenses' | 'unpaid'>('expenses');
  const navigate = useNavigate();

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

  const net = lifetimeCollected - lifetimeExpenses;
  const breakdownTotal = breakdown.reduce((sum, b) => sum + b.amount, 0);

  return (
    <AppLayout
      title={t('nav.reports')}
      actions={
        <button onClick={handleExportCsv} className="hidden md:flex px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>
          {t('reports.export')}
        </button>
      }
    >
      {/* Since you started: what came in, what went out, and what is left */}
      <HeroCard tone="from-emerald-700 to-teal-900">
        <p className="text-xs opacity-80">{t('reports.netTitle')}</p>
        <p className="font-currency-display text-[30px] leading-tight truncate">{formatPKR(net)}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <HeroTile icon="south_west" tone="text-emerald-300" value={formatPKR(lifetimeCollected)} label={t('reports.inShort')} />
          <HeroTile icon="north_east" tone="text-rose-300" value={formatPKR(lifetimeExpenses)} label={t('reports.outShort')} />
          <HeroTile icon="hourglass_top" tone="text-amber-300" value={formatPKR(lifetimePending)} label={t('reports.pendingShort')} />
        </div>
      </HeroCard>

      {/* Monthly hisaab PDF and the Hotel Eye register */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { to: '/reports/hisaab', icon: 'picture_as_pdf', tone: 'from-rose-500 to-red-600', title: t('hisaab.title'), sub: t('hisaab.cardSub') },
          { to: '/register', icon: 'badge', tone: 'from-sky-500 to-blue-600', title: t('register.title'), sub: t('register.cardSub') },
          { to: '/reports/health', icon: 'monitor_heart', tone: 'from-pink-500 to-rose-600', title: t('growth.health.title'), sub: t('growth.tools.healthSub') },
          { to: '/vacancy', icon: 'campaign', tone: 'from-violet-500 to-purple-600', title: t('growth.vacancy.title'), sub: t('growth.tools.vacancySub') },
        ].map((c) => (
          <button key={c.to} onClick={() => navigate(c.to)} className="bg-surface-card rounded-3xl p-md custom-shadow text-start active:scale-[0.98] transition-transform">
            <span className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${c.tone} text-white flex items-center justify-center`}>
              <span className="material-symbols-outlined">{c.icon}</span>
            </span>
            <p className="font-bold text-body-md mt-2">{c.title}</p>
            <p className="text-xs text-on-surface-variant">{c.sub}</p>
          </button>
        ))}
      </div>

      <button onClick={handleExportCsv} className="md:hidden w-full py-3 rounded-full bg-surface-card border border-border-subtle font-semibold text-body-sm flex items-center justify-center gap-2 custom-shadow">
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>download</span>
        {t('reports.export')}
      </button>

      <section className="bg-surface-card rounded-3xl p-md custom-shadow">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-headline-sm text-headline-sm">{t('reports.trendTitle')}</h3>
          <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-primary" />{t('finance.collected')}</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-accent-red" />{t('dashboard.expenses')}</span>
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} barGap={4}>
              <CartesianGrid vertical={false} stroke="rgb(var(--c-border-subtle))" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'rgb(var(--c-on-surface-variant))' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'rgb(var(--c-on-surface-variant))' }} width={44} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
              <Tooltip formatter={(v: number) => formatPKR(v)} cursor={{ fill: 'rgb(var(--c-surface-container))' }} contentStyle={{ borderRadius: 12, border: 'none' }} />
              <Bar dataKey="collected" name={t('finance.collected')} fill="rgb(var(--c-primary))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" name={t('dashboard.expenses')} fill="rgb(var(--c-accent-red))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { key: 'expenses', label: t('reports.breakdown'), icon: 'pie_chart' },
          { key: 'unpaid', label: t('reports.unpaidShort', { count: unpaidStudents.length }), icon: 'person_alert' },
        ]}
      />

      <div key={tab} className="animate-[fadeUp_.25s_ease-out]">
        {tab === 'expenses' ? (
          breakdown.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant text-center py-lg">{t('reports.noExpenses')}</p>
          ) : (
            <ListCard>
              {breakdown.map((b) => {
                const look = categoryLook(b.category);
                const pct = breakdownTotal ? Math.round((b.amount / breakdownTotal) * 100) : 0;
                return (
                  <div key={b.category} className="flex items-center gap-3 px-md py-3">
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${look.tone}`}>
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{look.icon}</span>
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-body-sm font-semibold truncate">{valueLabel('expenseCategory', b.category)}</p>
                        <p className="text-body-sm font-bold shrink-0">{formatPKR(b.amount)}</p>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="flex-1 h-1.5 rounded-full bg-surface-container overflow-hidden">
                          <div className="h-full rounded-full bg-accent-red" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] text-on-surface-variant w-8 text-end">{pct}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </ListCard>
          )
        ) : unpaidStudents.length === 0 ? (
          <div className="text-center py-lg">
            <span className="material-symbols-outlined text-success-green" style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}>verified</span>
            <p className="text-body-sm text-on-surface-variant mt-1">{t('reports.allPaid')}</p>
          </div>
        ) : (
          <ListCard>
            {unpaidStudents.map((s) => (
              <Link key={s.id} to={`/students/${s.id}`} className="flex items-center gap-3 px-md py-3 hover:bg-surface-container-low">
                <span className="w-10 h-10 rounded-xl bg-tint-red text-ink-red flex items-center justify-center font-bold text-sm shrink-0">{getInitials(s.name)}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body-sm font-bold truncate">{s.name}</span>
                  <span className="block text-xs text-on-surface-variant truncate">{[s.roomName, t('tenants.bedLabel', { bed: bedShort(s.bed) })].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="font-bold text-body-sm">{formatPKR(s.rent)}</span>
                <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
              </Link>
            ))}
          </ListCard>
        )}
      </div>
    </AppLayout>
  );
}
