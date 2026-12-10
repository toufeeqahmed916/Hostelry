import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { getFullActivity } from '../../lib/activity';
import { ActivityItem } from '../../types';
import { formatPKR } from '../../utils/format';

const formatRelativeDate = (iso: string): string => {
  const date = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const groupByDate = (items: ActivityItem[]): { label: string; items: ActivityItem[] }[] => {
  const groups: Record<string, ActivityItem[]> = {};
  items.forEach((item) => {
    const label = formatRelativeDate(item.date);
    (groups[label] ??= []).push(item);
  });
  return Object.entries(groups).map(([label, items]) => ({ label, items }));
};

const isOutgoing = (type: ActivityItem['type']) => type === 'expense_added' || type === 'salary_paid';

export default function HistoryPage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const activityQ = useQuery({ queryKey: ['activity-full', hostelId], queryFn: () => getFullActivity(hostelId) });
  const activity = activityQ.data ?? [];
  const grouped = useMemo(() => groupByDate(activity), [activity]);

  return (
    <AppLayout title="History">
      {activityQ.isLoading && <p className="text-body-sm text-on-surface-variant">Loading…</p>}

      {!activityQ.isLoading && activity.length === 0 && (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 56 }}>history</span>
          <p className="text-body-lg font-semibold mt-3">No Activity Yet</p>
          <p className="text-body-sm text-on-surface-variant mt-1 max-w-xs">
            Everything you do — adding students, marking rent paid, adding expenses — will show up here.
          </p>
        </div>
      )}

      <div className="space-y-5">
        {grouped.map((group) => (
          <div key={group.label}>
            <p className="text-xs font-bold text-on-surface-variant tracking-wide mb-2">{group.label.toUpperCase()}</p>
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
                    <span className={`font-bold text-body-sm shrink-0 ${isOutgoing(item.type) ? 'text-error-red' : 'text-success-green'}`}>
                      {isOutgoing(item.type) ? '- ' : '+ '}{formatPKR(item.amount)}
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
