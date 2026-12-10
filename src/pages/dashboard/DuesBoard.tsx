import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import type { DueBucket, DuesSummary } from '../../domain/collection';
import { formatPKR } from '../../utils/format';
import DueRow from './DueRow';
import ReminderQueue from './ReminderQueue';

// "Who owes today": Overdue / Due today / Next 7 days, plus "Remind all".
export default function DuesBoard({ dues, loading }: { dues: DuesSummary; loading: boolean }) {
  const { t } = useTranslation();
  const firstWithItems: DueBucket = dues.overdue.length ? 'overdue' : dues.today.length ? 'today' : 'upcoming';
  const [picked, setPicked] = useState<DueBucket | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const tab = picked ?? firstWithItems;

  const tabs: { key: DueBucket; label: string; count: number; total: number }[] = [
    { key: 'overdue', label: t('dues.overdue'), count: dues.overdue.length, total: dues.overdueTotal },
    { key: 'today', label: t('dues.today'), count: dues.today.length, total: dues.todayTotal },
    { key: 'upcoming', label: t('dues.next7'), count: dues.upcoming.length, total: dues.upcomingTotal },
  ];
  const list = tab === 'overdue' ? dues.overdue : tab === 'today' ? dues.today : dues.upcoming;
  const owing = [...dues.overdue, ...dues.today];

  return (
    <section className="bg-surface-card rounded-2xl p-md custom-shadow">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-headline-sm text-headline-sm">{t('dues.title')}</h3>
        {owing.length > 0 && (
          <button
            onClick={() => setQueueOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-success-green/10 text-success-green text-xs font-bold"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>campaign</span>
            {t('dues.remindAll', { count: owing.length })}
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2" role="tablist">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            role="tab"
            aria-selected={tab === tb.key}
            onClick={() => setPicked(tb.key)}
            className={`rounded-xl p-2.5 text-start border transition-colors ${
              tab === tb.key ? 'bg-on-surface text-surface border-on-surface' : 'border-border-subtle'
            }`}
          >
            <p className="text-xs font-semibold opacity-80 truncate">{tb.label}</p>
            <p className="font-bold text-lg leading-tight">{tb.count}</p>
            <p className="text-[11px] opacity-70 truncate">{formatPKR(tb.total)}</p>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-3"><SkeletonList rows={3} /></div>
      ) : list.length === 0 ? (
        <div className="py-lg text-center">
          <span className="material-symbols-outlined text-success-green" style={{ fontSize: 36 }}>verified</span>
          <p className="text-body-sm text-on-surface-variant mt-1">{t(`dues.empty.${tab}`)}</p>
        </div>
      ) : (
        <ul className="divide-y divide-border-subtle mt-1">
          {list.map((item) => (
            <DueRow key={`${item.student.id}-${item.year}-${item.month}`} item={item} />
          ))}
        </ul>
      )}

      <ReminderQueue items={owing} open={queueOpen} onClose={() => setQueueOpen(false)} />
    </section>
  );
}
