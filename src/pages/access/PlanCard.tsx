import { useTranslation } from 'react-i18next';
import type { Plan } from '../../domain/access';
import { formatPKR } from '../../utils/format';

const FEATURES = [
  ['groups', 'tenants'],
  ['notifications_active', 'reminders'],
  ['receipt_long', 'receipts'],
  ['account_balance_wallet', 'deposits'],
  ['badge', 'staff'],
  ['bar_chart', 'reports'],
  ['install_mobile', 'ownApp'],
  ['translate', 'urdu'],
] as const;

// The one plan, shown like an app-store paywall: price, promise, what you get.
export default function PlanCard({ plan, loading = false }: { plan: Plan | undefined; loading?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="plan-glow rounded-[28px] p-[1.5px] custom-shadow-lg">
      <div className="rounded-[27px] bg-surface-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            {plan ? (
              <p className="text-[34px] leading-none font-extrabold tracking-tight">{formatPKR(plan.price)}</p>
            ) : loading ? (
              <p className="h-[34px] w-36 rounded-lg bg-surface-container animate-pulse" aria-hidden />
            ) : (
              <p className="text-headline-sm font-extrabold">{t('access.askPrice')}</p>
            )}
            <p className="text-xs text-on-surface-variant mt-1.5">{plan?.lifetime === false ? t('access.perMonthShort') : t('access.oneTime')}</p>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined" style={{ fontSize: 26, fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
          </span>
        </div>

        <p className="mt-4 font-bold text-body-lg text-orange-600 dark:text-orange-400">{t('access.planName', { name: plan?.name ?? 'Lifetime' })}</p>
        <p className="text-body-sm text-on-surface-variant mt-1">{t('access.planPitch')}</p>

        <p className="mt-4 mb-2 font-semibold text-body-md">{t('access.whatYouGet')}</p>
        <ul className="rounded-2xl bg-orange-500/[0.06] dark:bg-orange-400/10 p-3 space-y-2.5">
          {FEATURES.map(([icon, key]) => (
            <li key={key} className="flex items-center gap-3 text-body-sm">
              <span className="w-7 h-7 shrink-0 rounded-full border border-orange-400/60 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{icon}</span>
              </span>
              {t(`access.features.${key}`)}
            </li>
          ))}
        </ul>
        {plan && (
          <p className="mt-3 text-xs text-on-surface-variant text-center">
            {plan.maxBeds ? t('access.limitBeds', { count: plan.maxBeds }) : t('access.unlimitedBeds')} · {t('access.hostelsCount', { count: plan.maxHostels })}
          </p>
        )}
      </div>
    </div>
  );
}
