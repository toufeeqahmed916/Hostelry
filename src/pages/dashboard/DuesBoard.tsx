import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import type { DueBucket, DuesSummary } from '../../domain/collection';
import { formatPKR } from '../../utils/format';
import DueRow from './DueRow';
import ReminderQueue from './ReminderQueue';

const LIMIT = 4;
const DOT: Record<DueBucket, string> = { overdue: 'bg-error text-white', today: 'bg-pending-amber text-white', upcoming: 'bg-on-surface text-surface' };

// "Who owes today": Overdue / Due today / Next 7 days, plus "Remind all".
// Shows the first few; "Show all" opens the rest so the home screen stays short.
export default function DuesBoard({ dues, loading }: { dues: DuesSummary; loading: boolean }) {
  const { t } = useTranslation();
  const firstWithItems: DueBucket = dues.overdue.length ? 'overdue' : dues.today.length ? 'today' : 'upcoming';
  const [picked, setPicked] = useState<DueBucket | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const tab = picked ?? firstWithItems;

  const tabs: { key: DueBucket; label: string; count: number; total: number }[] = [
    { key: 'overdue', label: t('dues.overdue'), count: dues.overdue.length, total: dues.overdueTotal },
    { key: 'today', label: t('dues.today'), count: dues.today.length, total: dues.todayTotal },
    { key: 'upcoming', label: t('dues.next7'), count: dues.upcoming.length, total: dues.upcomingTotal },
  ];
  const list = tab === 'overdue' ? dues.overdue : tab === 'today' ? dues.today : dues.upcoming;
  const owing = [...dues.overdue, ...dues.today];
  const current = tabs.find((x) => x.key === tab)!;

  const shown = showAll ? list : list.slice(0, LIMIT);

  return (
    <section className="bg-surface-card rounded-3xl p-md custom-shadow">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="font-headline-sm text-headline-sm">{t('dues.title')}</h3>
        {owing.length > 0 && (
          <button
            onClick={() => setQueueOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-success-green text-white text-xs font-bold shadow-sm active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>campaign</span>
            {t('dues.remindAll', { count: owing.length })}
          </button>
        )}
      </div>

      {/* Segmented tabs: Overdue / Today / Next 7 days */}
      <div className="bg-surface-container rounded-full p-1 grid grid-cols-3 gap-1" role="tablist">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            role="tab"
            aria-selected={tab === tb.key}
            onClick={() => { setPicked(tb.key); setShowAll(false); }}
            className={`rounded-full px-1 py-2 text-[11px] font-semibold flex items-center justify-center gap-1 transition-all min-w-0 ${
              tab === tb.key ? 'bg-surface-card text-on-surface shadow-sm' : 'text-on-surface-variant'
            }`}
          >
            <span className="truncate">{tb.label}</span>
            <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] shrink-0 flex items-center justify-center ${tb.count ? DOT[tb.key] : 'bg-surface-container-high text-on-surface-variant'}`}>{tb.count}</span>
          </button>
        ))}
      </div>
      {current.total > 0 && (
        <p className="text-xs text-on-surface-variant mt-2 ms-1">{t('dues.tabTotal', { amount: formatPKR(current.total) })}</p>
      )}

      {loading ? (
        <div className="mt-3"><SkeletonList rows={3} /></div>
      ) : list.length === 0 ? (
        <div className="py-lg text-center">
          <span className="w-14 h-14 mx-auto rounded-full bg-success-green/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-success-green" style={{ fontSize: 30, fontVariationSettings: "'FILL' 1" }}>verified</span>
          </span>
          <p className="text-body-sm text-on-surface-variant mt-2">{t(`dues.empty.${tab}`)}</p>
        </div>
      ) : (
        <>
          <ul key={tab} className="divide-y divide-border-subtle mt-1 animate-[fadeUp_.25s_ease-out]">
            {shown.map((item) => (
              <DueRow key={`${item.student.id}-${item.year}-${item.month}`} item={item} />
            ))}
          </ul>
          {list.length > LIMIT && (
            <button onClick={() => setShowAll((v) => !v)} className="w-full mt-1 py-2.5 rounded-full bg-surface-container text-body-sm font-semibold flex items-center justify-center gap-1">
              {showAll ? t('dues.showLess') : t('dues.showAll', { count: list.length })}
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{showAll ? 'expand_less' : 'expand_more'}</span>
            </button>
          )}
        </>
      )}

      <ReminderQueue items={owing} open={queueOpen} onClose={() => setQueueOpen(false)} />
    </section>
  );
}
