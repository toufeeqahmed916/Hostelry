import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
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


export default function HistoryPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const activityQ = useQuery({ queryKey: ['activity-full', hostelId], queryFn: () => getFullActivity(hostelId) });
  const activity = activityQ.data ?? [];
  const grouped = useMemo(() => groupByDate(activity), [activity]);

  return (
    <AppLayout title={t('nav.history')}>
      {activityQ.isLoading && <SkeletonList rows={5} />}

      {!activityQ.isLoading && activity.length === 0 && (
        <EmptyState icon="history" title={t('history.emptyTitle')} message={t('history.emptyMessage')} />
      )}

      <div className="space-y-5">
        {grouped.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-bold text-on-surface-variant tracking-wide mb-2 uppercase">{group.label}</p>
            <div className="space-y-2">
              {group.items.map((item) => (
                <div key={item.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: item.iconBg }}>
                    <span className="material-symbols-outlined" style={{ color: item.iconColor, fontSize: 18 }}>{item.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-body-sm text-body-sm font-bold truncate">{item.title}</p>
                    <p className="text-xs text-on-surface-variant truncate">{item.subtitle}</p>
                  </div>
                  {item.amount != null && (
                    <span
                      dir="ltr"
                      className={`font-bold text-body-sm shrink-0 ${item.sign === '-' ? 'text-error-red' : item.sign === '+' ? 'text-success-green' : 'text-on-surface-variant'}`}
                    >
                      {item.sign ? `${item.sign} ` : ''}{formatPKR(item.amount)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}
