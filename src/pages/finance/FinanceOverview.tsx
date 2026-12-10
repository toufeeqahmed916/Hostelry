import { formatPKR } from '../../utils/format';

export interface OverviewNumbers {
  total: number;
  done: number; // collected (income) or paid (expenses)
  outstanding: number;
}

// Dark summary card plus, on the income tab, rent vs guest income cards.
export default function FinanceOverview({
  tab, label, numbers, rent, guests,
}: {
  tab: 'income' | 'expense';
  label: string;
  numbers: OverviewNumbers;
  rent?: { collected: number; invoiced: number };
  guests?: { total: number; count: number };
}) {
  const isIncome = tab === 'income';
  const showSplit = isIncome && rent && guests && (rent.invoiced > 0 || guests.total > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-card-gap">
      <div className="lg:col-span-7 bg-primary text-on-primary rounded-2xl p-md custom-shadow relative overflow-hidden">
        <p className="text-xs opacity-60 tracking-wide">{isIncome ? 'INCOME OVERVIEW' : 'EXPENSE OVERVIEW'} · {label.toUpperCase()}</p>
        <p className="text-xs opacity-70 mt-2">{isIncome ? 'Total Invoiced' : 'Total Expenses'}</p>
        <p className="font-currency-display text-[32px] font-bold mt-0.5">{formatPKR(numbers.total)}</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
            <p className="text-xs opacity-70">{isIncome ? 'Collected' : 'Paid'}</p>
            <p className="font-semibold text-success-green mt-0.5">{formatPKR(numbers.done)}</p>
          </div>
          <div className="bg-white/10 border border-white/5 rounded-xl p-3 backdrop-blur-sm">
            <p className="text-xs opacity-70">Outstanding</p>
            <p className="font-semibold text-error-red mt-0.5">{formatPKR(numbers.outstanding)}</p>
          </div>
        </div>
      </div>

      {showSplit ? (
        <div className="lg:col-span-5 grid grid-cols-1 gap-card-gap">
          <SplitCard icon="apartment" dot="bg-primary" iconBg="bg-primary/10 text-primary" title="RENT INCOME" value={rent.collected} sub={`of ${formatPKR(rent.invoiced)} invoiced from students`} />
          <SplitCard
            icon="person_pin"
            dotStyle={{ backgroundColor: '#0891b2' }}
            iconBg="bg-secondary-container text-secondary"
            title="GUEST INCOME"
            value={guests.total}
            sub={`${guests.count} stay${guests.count !== 1 ? 's' : ''} · paid upfront`}
          />
        </div>
      ) : (
        <div className="lg:col-span-5" />
      )}
    </div>
  );
}

function SplitCard({
  icon, dot, dotStyle, iconBg, title, value, sub,
}: {
  icon: string; dot?: string; dotStyle?: React.CSSProperties; iconBg: string; title: string; value: number; sub: string;
}) {
  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-4">
      <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}>
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <span className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1">
          <span className={`w-2 h-2 rounded-full ${dot ?? ''}`} style={dotStyle} /> {title}
        </span>
        <p className="text-xl font-bold mt-0.5">{formatPKR(value)}</p>
        <p className="text-xs text-on-surface-variant">{sub}</p>
      </div>
    </div>
  );
}
