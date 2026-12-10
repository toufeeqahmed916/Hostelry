import { useTranslation } from 'react-i18next';
import type { Payment } from '../../../types';
import { formatDate, formatPKR, monthName } from '../../../utils/format';

const LOOK = {
  paid: { icon: 'check_circle', tile: 'bg-success-green/10 text-success-green', text: 'text-success-green', label: 'common.paid' },
  partial: { icon: 'timelapse', tile: 'bg-pending-amber/10 text-pending-amber', text: 'text-pending-amber', label: 'finance.partial' },
  unpaid: { icon: 'schedule', tile: 'bg-error/10 text-error', text: 'text-error', label: 'common.unpaid' },
} as const;

// Month-by-month rent for one tenant, newest first, in one card.
export default function PaymentHistory({ history }: { history: Payment[] }) {
  const { t } = useTranslation();
  if (history.length === 0) {
    return (
      <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
        <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 36 }}>receipt_long</span>
        <p className="text-body-sm text-on-surface-variant mt-1">{t('tenants.noPayments')}</p>
      </div>
    );
  }
  return (
    <div className="bg-surface-card rounded-3xl custom-shadow divide-y divide-border-subtle overflow-hidden">
      {history.map((p) => {
        const look = LOOK[p.paid ? 'paid' : p.paidAmount > 0 ? 'partial' : 'unpaid'];
        return (
          <div key={p.id} className="flex items-center gap-3 px-md py-3">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${look.tile}`}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{look.icon}</span>
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-body-sm font-semibold">{monthName(p.month)} {p.year}</p>
              <p className="text-xs text-on-surface-variant">{p.paidDate ? formatDate(p.paidDate) : t('finance.notPaidYet')}</p>
            </div>
            <div className="text-end">
              <p className="text-body-sm font-bold">{formatPKR(p.amount)}</p>
              <p className={`text-[11px] font-semibold ${look.text}`}>{t(look.label)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
