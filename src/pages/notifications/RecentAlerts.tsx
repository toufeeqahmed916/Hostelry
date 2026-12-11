import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ListCard } from '../../components/ui/kit';
import { getMyAlerts, markAlertsRead, type AppAlert } from '../../lib/alerts';
import { formatDate, formatPKR, formatTime } from '../../utils/format';

const LOOK: Record<AppAlert['kind'], { icon: string; tone: string }> = {
  dues: { icon: 'payments', tone: 'bg-rose-100 text-rose-700' },
  plan_expiry: { icon: 'event_busy', tone: 'bg-amber-100 text-amber-700' },
  access_request: { icon: 'person_add', tone: 'bg-sky-100 text-sky-700' },
};

// Alerts saved by the database (the same ones sent as push alerts).
// Opening this page marks them as read.
export default function RecentAlerts() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-alerts'], queryFn: getMyAlerts });
  const alerts = q.data ?? [];

  useEffect(() => {
    const unread = alerts.filter((a) => !a.readAt).map((a) => a.id);
    if (unread.length) {
      // Keep the list on screen; just mark them read here and in the bell badge.
      const now = new Date().toISOString();
      markAlertsRead(unread)
        .then(() => qc.setQueryData<AppAlert[]>(['my-alerts'], (old) => old?.map((a) => (unread.includes(a.id) ? { ...a, readAt: now } : a))))
        .catch(() => undefined);
    }
  }, [alerts.length]);

  if (!alerts.length) return null;

  const text = (a: AppAlert) => {
    const p = a.params;
    if (a.kind === 'dues') {
      return { title: t('alerts.text.duesTitle', { hostel: p.hostel }), body: t('alerts.text.duesBody', { amount: formatPKR(Number(p.amount)), overdue: p.overdue, today: p.today }) };
    }
    if (a.kind === 'plan_expiry') {
      return { title: t('alerts.text.planTitle'), body: Number(p.days) === 0 ? t('alerts.text.planToday') : t('alerts.text.planBody', { count: Number(p.days) }) };
    }
    return { title: p.kind === 'renewal' ? t('alerts.text.renewalTitle') : t('alerts.text.requestTitle'), body: [p.name, p.hostel, p.city].filter(Boolean).join(' · ') };
  };

  return (
    <ListCard title={t('alerts.recent')}>
      {alerts.slice(0, 8).map((a) => {
        const x = text(a);
        return (
          <button key={a.id} onClick={() => a.link && navigate(a.link)} className="w-full px-md py-3 flex items-start gap-3 text-start hover:bg-surface-container-low">
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${LOOK[a.kind]?.tone ?? ''}`}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{LOOK[a.kind]?.icon ?? 'notifications'}</span>
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-2">
                <span className="text-body-sm font-bold truncate">{x.title}</span>
                {!a.readAt && <span className="w-2 h-2 rounded-full bg-error shrink-0" />}
              </span>
              <span className="block text-xs text-on-surface-variant">{x.body}</span>
              <span className="block text-[11px] text-on-surface-variant mt-0.5">{formatDate(a.createdAt)} · {formatTime(a.createdAt)}</span>
            </span>
          </button>
        );
      })}
    </ListCard>
  );
}
