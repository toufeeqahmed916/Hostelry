import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEFAULT_ALERT_SETTINGS, getAlertSettings, getPushState, saveAlertSettings, turnOffPush, turnOnPush,
  type AlertSettings, type PushState,
} from '../../lib/alerts';

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;

// "Alerts on this phone": turn push on/off, choose which alerts, quiet hours.
export default function PushCard() {
  const { t } = useTranslation();
  const { session, isAdmin } = useAuth();
  const userId = session?.user.id ?? '';
  const qc = useQueryClient();
  const [state, setState] = useState<PushState | null>(null);
  const [open, setOpen] = useState(false);

  const refresh = () => getPushState().then(setState).catch(() => setState('unsupported'));
  useEffect(() => { void refresh(); }, []);

  const settingsQ = useQuery({ queryKey: ['alert-settings'], queryFn: getAlertSettings });
  const settings = settingsQ.data ?? DEFAULT_ALERT_SETTINGS;

  const saveMut = useMutation({
    mutationFn: (s: AlertSettings) => saveAlertSettings(userId, s),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-settings'] }),
    meta: { successMessage: t('alerts.saved') },
  });
  const pushMut = useMutation({
    mutationFn: (on: boolean) => (on ? turnOnPush(userId, settings) : turnOffPush()),
    onSettled: () => { void refresh(); qc.invalidateQueries({ queryKey: ['alert-settings'] }); },
  });

  const on = state === 'on';
  const set = (patch: Partial<AlertSettings>) => saveMut.mutate({ ...settings, ...patch });

  const note =
    state === 'ios-install' ? t('alerts.iosInstall')
    : state === 'blocked' ? t('alerts.blockedHint')
    : state === 'unsupported' ? t('alerts.unsupported')
    : state === 'not-set-up' ? t('alerts.notSetUp')
    : null;

  const choices: { key: 'dues' | 'plan' | 'requests'; label: string; sub: string }[] = [
    { key: 'dues', label: t('alerts.kinds.dues'), sub: t('alerts.kinds.duesSub') },
    { key: 'plan', label: t('alerts.kinds.plan'), sub: t('alerts.kinds.planSub') },
    ...(isAdmin ? [{ key: 'requests' as const, label: t('alerts.kinds.requests'), sub: t('alerts.kinds.requestsSub') }] : []),
  ];

  return (
    <section className="bg-surface-card rounded-3xl custom-shadow overflow-hidden">
      <div className="flex items-center gap-3 p-md">
        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white bg-gradient-to-br ${on ? 'from-emerald-500 to-green-600' : 'from-zinc-500 to-zinc-700'}`}>
          <span className="material-symbols-outlined">{on ? 'notifications_active' : 'notifications_off'}</span>
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-body-md">{t('alerts.title')}</p>
          <p className="text-xs text-on-surface-variant">{on ? t('alerts.onLine') : t('alerts.offLine')}</p>
        </div>
        {(state === 'on' || state === 'off') && (
          <button
            role="switch"
            aria-checked={on}
            aria-label={t('alerts.title')}
            onClick={() => pushMut.mutate(!on)}
            disabled={pushMut.isPending}
            className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 disabled:opacity-50 ${on ? 'bg-success-green' : 'bg-surface-container-high'}`}
          >
            <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5 rtl:-translate-x-5' : ''}`} />
          </button>
        )}
      </div>

      {note && (
        <p className="mx-md mb-md -mt-1 rounded-2xl bg-pending-amber/10 text-pending-amber text-xs font-semibold px-3 py-2 flex gap-2">
          <span className="material-symbols-outlined shrink-0" style={{ fontSize: 16 }}>{state === 'ios-install' ? 'ios_share' : 'info'}</span>
          {note}
        </p>
      )}

      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-md py-3 border-t border-border-subtle text-body-sm font-semibold">
        {t('alerts.choose')}
        <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 20 }}>{open ? 'expand_less' : 'expand_more'}</span>
      </button>

      {open && (
        <div className="px-md pb-md space-y-2 animate-[fadeUp_.2s_ease-out]">
          {choices.map((c) => (
            <label key={c.key} className="flex items-center gap-3 rounded-2xl bg-surface-container-low px-3 py-2.5 cursor-pointer">
              <span className="flex-1 min-w-0">
                <span className="block text-body-sm font-semibold">{c.label}</span>
                <span className="block text-xs text-on-surface-variant">{c.sub}</span>
              </span>
              <input type="checkbox" className="w-5 h-5 accent-[rgb(var(--c-primary))]" checked={settings[c.key]} disabled={saveMut.isPending} onChange={(e) => set({ [c.key]: e.target.checked })} />
            </label>
          ))}
          <div className="rounded-2xl bg-surface-container-low px-3 py-2.5">
            <p className="text-body-sm font-semibold">{t('alerts.quiet')}</p>
            <p className="text-xs text-on-surface-variant mb-2">{t('alerts.quietSub')}</p>
            <div className="flex items-center gap-2 text-body-sm">
              <select className="flex-1 rounded-lg border border-border-subtle bg-surface-card px-2 py-2" value={settings.quietStart} onChange={(e) => set({ quietStart: Number(e.target.value) })} aria-label={t('alerts.from')}>
                {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
              <span className="text-on-surface-variant">{t('alerts.to')}</span>
              <select className="flex-1 rounded-lg border border-border-subtle bg-surface-card px-2 py-2" value={settings.quietEnd} onChange={(e) => set({ quietEnd: Number(e.target.value) })} aria-label={t('alerts.to')}>
                {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
