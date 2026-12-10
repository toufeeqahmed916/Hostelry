import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getMyPlan } from '../lib/access';
import { bannerFor } from '../domain/access';

// "Your plan ends in 3 days" / "ended, renew" / "view only" strip at the top of every page.
export default function PlanBanner() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['my-plan'], queryFn: getMyPlan, staleTime: 30 * 60_000 });
  const b = bannerFor(q.data);
  if (!b || !q.data) return null;
  const p = q.data;
  const tone = {
    info: 'bg-surface-container-low text-on-surface border-border-subtle',
    warning: 'bg-pending-amber/10 text-on-surface border-pending-amber/40',
    danger: 'bg-error-container/50 text-on-surface border-error/40',
  }[b.tone];

  return (
    <div role="status" className={`rounded-xl border px-md py-3 flex flex-wrap items-center gap-x-3 gap-y-2 ${tone}`}>
      <span className="material-symbols-outlined">{b.tone === 'danger' ? 'lock' : 'schedule'}</span>
      <p className="flex-1 min-w-[200px] text-body-sm">
        {p.renewalPending ? t('plan.renewalPending') : t(`plan.${b.kind}`, { count: p.daysLeft ?? 0 })}
      </p>
      {!p.renewalPending && (
        <Link to="/renew" className="px-4 py-1.5 rounded-full bg-primary text-on-primary text-body-sm font-bold">
          {t('plan.renew')}
        </Link>
      )}
    </div>
  );
}
