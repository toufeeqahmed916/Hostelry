import { useTranslation } from 'react-i18next';
import Ring from '../../components/ui/Ring';
import { formatPKR } from '../../utils/format';

export interface OverviewNumbers {
  total: number;
  done: number; // collected (income) or paid (expenses)
  outstanding: number;
}

// One dark card: a ring for how much is collected (or paid), the total, and
// small boxes underneath. On the income tab the boxes also split rent and guests.
export default function FinanceOverview({
  tab, label, numbers, rent, guests,
}: {
  tab: 'income' | 'expense';
  label: string;
  numbers: OverviewNumbers;
  rent?: { collected: number; invoiced: number };
  guests?: { total: number; count: number };
}) {
  const { t } = useTranslation();
  const isIncome = tab === 'income';
  const pct = numbers.total > 0 ? Math.round((numbers.done / numbers.total) * 100) : 0;
  const tiles = [
    { label: isIncome ? t('finance.collected') : t('common.paid'), value: numbers.done, tone: 'text-emerald-300', icon: 'check_circle' },
    { label: t('finance.outstanding'), value: numbers.outstanding, tone: numbers.outstanding > 0 ? 'text-amber-300' : 'text-emerald-300', icon: 'hourglass_top' },
  ];
  if (isIncome && guests && guests.total > 0) {
    tiles.push({ label: t('finance.guestIncome'), value: guests.total, tone: 'text-sky-300', icon: 'person_pin' });
  }

  return (
    <section
      key={tab}
      className={`rounded-3xl text-white p-md md:p-lg custom-shadow-lg relative overflow-hidden animate-[fadeUp_.25s_ease-out] bg-gradient-to-br ${isIncome ? 'from-zinc-900 to-zinc-700' : 'from-rose-700 to-red-900'}`}
    >
      <div className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-white/5" aria-hidden />
      <div className="flex items-center gap-4 relative">
        <Ring pct={pct} size={80} stroke={9}>
          <span className="font-bold text-body-md leading-none">{pct}%</span>
          <span className="text-[9px] opacity-75 mt-0.5">{isIncome ? t('dashboard.collectedShort') : t('finance.paidShort')}</span>
        </Ring>
        <div className="flex-1 min-w-0">
          <p className="text-xs opacity-75 truncate">{isIncome ? t('finance.totalInvoiced') : t('finance.totalExpenses')} · {label}</p>
          <p className="font-currency-display text-[28px] md:text-[34px] leading-tight truncate">{formatPKR(numbers.total)}</p>
          {isIncome && rent && rent.invoiced > 0 && (
            <p className="text-xs opacity-75 truncate">{t('finance.rentLine', { collected: formatPKR(rent.collected), invoiced: formatPKR(rent.invoiced) })}</p>
          )}
        </div>
      </div>
      <div className={`grid gap-2 mt-4 relative ${tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {tiles.map((x) => (
          <div key={x.icon} className="rounded-2xl bg-white/10 px-2.5 py-2.5 min-w-0">
            <span className={`material-symbols-outlined ${x.tone}`} style={{ fontSize: 18 }}>{x.icon}</span>
            <p className="font-bold text-[12px] min-[400px]:text-body-sm truncate mt-0.5">{formatPKR(x.value)}</p>
            <p className="text-[11px] opacity-75 truncate">{x.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
