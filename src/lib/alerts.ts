import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError, UserError } from './errors';
import i18n from '../i18n';

// Alerts (Phase 9, migration 0015): the in-app list, the owner's choices,
// and push notifications on this phone.

export type AlertKind = 'dues' | 'plan_expiry' | 'access_request';

export interface AppAlert {
  id: string;
  kind: AlertKind;
  params: Record<string, string | number>;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AlertSettings {
  dues: boolean;
  plan: boolean;
  requests: boolean;
  quietStart: number; // hour 0-23, Pakistan time
  quietEnd: number;
  language: 'en' | 'ur';
}

export const DEFAULT_ALERT_SETTINGS: AlertSettings = { dues: true, plan: true, requests: true, quietStart: 22, quietEnd: 8, language: 'en' };

// Returns [] before migration 0015 is run, so the bell page still works.
export const getMyAlerts = async (): Promise<AppAlert[]> => {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, kind, params, link, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return (data ?? []).map((n: any) => ({ id: n.id, kind: n.kind, params: n.params ?? {}, link: n.link, readAt: n.read_at, createdAt: n.created_at }));
};

export const markAlertsRead = async (ids: string[]) => {
  if (!ids.length) return;
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
  if (error && isMissingInDatabase(error)) return;
  throwIfError(error);
};

export const getAlertSettings = async (): Promise<AlertSettings> => {
  const { data, error } = await supabase.from('notification_settings').select('*').maybeSingle();
  if (error && isMissingInDatabase(error)) return DEFAULT_ALERT_SETTINGS;
  throwIfError(error);
  if (!data) return { ...DEFAULT_ALERT_SETTINGS, language: i18n.language === 'ur' ? 'ur' : 'en' };
  return { dues: data.dues, plan: data.plan, requests: data.requests, quietStart: data.quiet_start, quietEnd: data.quiet_end, language: data.language };
};

export const saveAlertSettings = async (userId: string, s: AlertSettings) => {
  const { error } = await supabase.from('notification_settings').upsert({
    user_id: userId,
    dues: s.dues,
    plan: s.plan,
    requests: s.requests,
    quiet_start: s.quietStart,
    quiet_end: s.quietEnd,
    language: s.language,
    updated_at: new Date().toISOString(),
  });
  if (error && isMissingInDatabase(error)) throw new UserError(i18n.t('alerts.needsUpdate'));
  throwIfError(error);
};

// ---------- push on this phone ----------
const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export type PushState = 'unsupported' | 'not-set-up' | 'ios-install' | 'blocked' | 'off' | 'on';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const getPushState = async (): Promise<PushState> => {
  // iPhone only allows alerts for apps added to the Home Screen (iOS 16.4+).
  if (isIos() && !isInstalled()) return 'ios-install';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!VAPID) return 'not-set-up';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
};

const keyBytes = (base64: string) => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const turnOnPush = async (userId: string, settings: AlertSettings) => {
  if (!VAPID) throw new UserError(i18n.t('alerts.notSetUp'));
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new UserError(i18n.t('alerts.blockedHint'));
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) }));
  const json = sub.toJSON();
  const { error } = await supabase.from('notification_subscriptions').upsert(
    { user_id: userId, endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '', user_agent: navigator.userAgent.slice(0, 200) },
    { onConflict: 'endpoint' }
  );
  if (error && isMissingInDatabase(error)) throw new UserError(i18n.t('alerts.needsUpdate'));
  throwIfError(error);
  // Alerts come in the app's language.
  await saveAlertSettings(userId, { ...settings, language: i18n.language === 'ur' ? 'ur' : 'en' });
};

export const turnOffPush = async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from('notification_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
};
