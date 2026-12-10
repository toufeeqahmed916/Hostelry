import { useTranslation } from 'react-i18next';
import { formatPKR } from '../../utils/format';

// Same three numbers as the Dashboard: tenants, occupancy, outstanding.
export default function StudentStats({ activeCount, occupancyPct, pendingAmount }: { activeCount: number; occupancyPct: number; pendingAmount: number }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-card-gap">
      <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col justify-between">
        <div className="w-10 h-10 rounded-lg bg-primary-container flex items-center justify-center text-on-primary-container">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>group</span>
        </div>
        <div className="mt-3">
          <p className="font-currency-display text-currency-display">{activeCount}</p>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase opacity-70">{t('nav.tenants')}</p>
        </div>
      </div>
      <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col items-center justify-center gap-2">
        <div className="relative w-20 h-20 flex items-center justify-center">
          <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="48" cy="48" r="40" fill="none" stroke="rgb(var(--c-surface-container-highest))" strokeWidth="8" />
            <circle cx="48" cy="48" r="40" fill="none" stroke="rgb(var(--c-primary))" strokeWidth="8" strokeDasharray={`${occupancyPct * 2.513} 251.3`} strokeLinecap="round" />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="font-semibold text-[20px]">{occupancyPct}%</span>
            <span className="text-[9px] font-label-md opacity-60">{t('tenants.occupiedShort')}</span>
          </div>
        </div>
      </div>
      <div className="bg-primary text-on-primary rounded-xl p-md custom-shadow flex flex-col justify-between">
        <div className="flex items-center justify-between opacity-70">
          <span className="font-label-md text-label-md tracking-widest">{t('finance.outstanding')}</span>
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>account_balance_wallet</span>
        </div>
        <div className="mt-3">
          <p className="font-currency-display text-currency-display">{formatPKR(pendingAmount)}</p>
        </div>
      </div>
    </div>
  );
}
