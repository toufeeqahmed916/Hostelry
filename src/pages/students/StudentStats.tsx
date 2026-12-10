import { useTranslation } from 'react-i18next';
import Ring from '../../components/ui/Ring';
import { formatPKR } from '../../utils/format';

// One short card: tenants, beds used (ring) and money still to collect.
export default function StudentStats({ activeCount, occupancyPct, pendingAmount }: { activeCount: number; occupancyPct: number; pendingAmount: number }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-3xl bg-primary text-on-primary p-md custom-shadow-lg flex items-center gap-4">
      <Ring pct={occupancyPct} size={64} stroke={7}>
        <span className="font-bold text-body-sm leading-none">{occupancyPct}%</span>
      </Ring>
      <div className="flex-1 grid grid-cols-2 gap-3 min-w-0">
        <div className="min-w-0">
          <p className="font-currency-display text-[26px] leading-tight">{activeCount}</p>
          <p className="text-[11px] opacity-70 truncate">{t('tenants.livingNow')}</p>
        </div>
        <div className="min-w-0">
          <p className={`font-currency-display text-[20px] leading-tight mt-1 truncate ${pendingAmount > 0 ? 'text-amber-300' : 'text-emerald-300'}`}>{formatPKR(pendingAmount)}</p>
          <p className="text-[11px] opacity-70 truncate">{t('finance.outstanding')}</p>
        </div>
      </div>
    </div>
  );
}
