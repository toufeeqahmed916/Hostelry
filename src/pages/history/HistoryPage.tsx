import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import { Chips, ListCard } from '../../components/ui/kit';
import { useAuth } from '../../contexts/AuthContext';
import { getFullActivity } from '../../lib/activity';
import { ActivityItem } from '../../types';
import { formatDate, formatPKR } from '../../utils/format';

const formatRelativeDate = (iso: string): string => {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return i18n.t('common.today');
  if (diffDays === 1) return i18n.t('history.yesterday');
  if (diffDays < 7) return i18n.t('history.daysAgo', { count: diffDays });
  return formatDate(date);
};

const groupByDate = (items: ActivityItem[]): { label: string; items: ActivityItem[] }[] => {
  const groups: Record<string, ActivityItem[]> = {};
  items.forEach((item) => {
    const label = formatRelativeDate(item.date);
    (groups[label] ??= []).push(item);
  });
  return Object.entries(groups).map(([label, items]) => ({ label, items }));
};


type Filter = 'all' | 'in' | 'out';

// Everything that happened, newest first, one card per day.
// Chips filter to money in (+) or money out (-).
export default function HistoryPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const [filter, setFilter] = useState<Filter>('all');
  const activityQ = useQuery({ queryKey: ['activity-full', hostelId], queryFn: () => getFullActivity(hostelId) });
  const activity = activityQ.data ?? [];
  const shown = useMemo(
    () => activity.filter((a) => filter === 'all' || (filter === 'in' ? a.sign === '+' : a.sign === '-')),
    [activity, filter]
  );
  const grouped = useMemo(() => groupByDate(shown), [shown]);
  const sum = (sign: '+' | '-') => activity.filter((a) => a.sign === sign).reduce((n, a) => n + (a.amount ?? 0), 0);

  return (
    <AppLayout title={t('nav.history')}>
      {activityQ.isLoading && <SkeletonList rows={5} />}

      {!activityQ.isLoading && activity.length === 0 && (
        <EmptyState icon="history" title={t('history.emptyTitle')} message={t('history.emptyMessage')} />
      )}

      {activity.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-card-gap">
            <div className="rounded-3xl bg-success-green/10 p-md">
              <span className="material-symbols-outlined text-success-green" style={{ fontSize: 20 }}>south_west</span>
              <p className="font-bold text-body-lg text-success-green truncate">{formatPKR(sum('+'))}</p>
              <p className="text-xs text-on-surface-variant">{t('history.moneyIn')}</p>
            </div>
            <div className="rounded-3xl bg-error/10 p-md">
              <span className="material-symbols-outlined text-error" style={{ fontSize: 20 }}>north_east</span>
              <p className="font-bold text-body-lg text-error truncate">{formatPKR(sum('-'))}</p>
              <p className="text-xs text-on-surface-variant">{t('history.moneyOut')}</p>
            </div>
          </div>
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              { key: 'all', label: t('common.all'), count: activity.length },
              { key: 'in', label: t('history.moneyIn'), count: activity.filter((a) => a.sign === '+').length },
              { key: 'out', label: t('history.moneyOut'), count: activity.filter((a) => a.sign === '-').length },
            ]}
          />
        </>
      )}

      <div className="space-y-5">
        {grouped.map((group) => (
          <section key={group.label}>
            <p className="text-xs font-bold text-on-surface-variant tracking-wide mb-2 ms-1 uppercase">{group.label}</p>
            <ListCard>
              {group.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-md py-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: item.iconBg }}>
                    <span className="material-symbols-outlined" style={{ color: item.iconColor, fontSize: 20 }}>{item.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body-sm font-bold truncate">{item.title}</p>
                    <p className="text-xs text-on-surface-variant truncate">{item.subtitle}</p>
                  </div>
                  {item.amount != null && (
                    <span
                      dir="ltr"
                      className={`font-bold text-body-sm shrink-0 ${item.sign === '-' ? 'text-error' : item.sign === '+' ? 'text-success-green' : 'text-on-surface-variant'}`}
                    >
                      {item.sign ? `${item.sign} ` : ''}{formatPKR(item.amount)}
                    </span>
                  )}
                </div>
              ))}
            </ListCard>
          </section>
        ))}
      </div>
    </AppLayout>
  );
}
