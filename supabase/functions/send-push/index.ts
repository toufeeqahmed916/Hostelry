// Supabase Edge Function: send-push
// ------------------------------------------------------------
// Runs on Supabase's servers. Every 5 minutes the database (migration 0015,
// kick_push_sender) calls it when there are new alerts. It sends each new
// alert to the owner's phones as a push notification, then marks it sent.
//
// - Only the database can call it: the request must carry the secret from
//   the push_config table (header x-push-secret = PUSH_SECRET).
// - Quiet hours: alerts made during someone's quiet hours wait until they end.
// - Phones that were uninstalled / blocked are removed automatically.
//
// Secrets to set (Supabase → Edge Functions → Secrets): VAPID_PUBLIC_KEY,
// VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:you@example.com), PUSH_SECRET.
// Deploy with "Verify JWT" turned OFF. Steps: docs/PHASE8_9_REPORT.md.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Lang = 'en' | 'ur';
interface Alert { id: string; user_id: string; kind: string; params: Record<string, any>; link: string | null; created_at: string }
interface Settings { quiet_start: number; quiet_end: number; language: Lang }

const fmt = (n: number) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-PK');

// Same words as the app (en.json / ur.json → "alerts"). Keep them in step.
const TEXT: Record<Lang, Record<string, (p: Record<string, any>) => { title: string; body: string }>> = {
  en: {
    dues: (p) => ({
      title: `${p.hostel}: rent due`,
      body: `${fmt(p.amount)} to collect. ${p.overdue} late, ${p.today} due today. Tap to see who.`,
    }),
    plan_expiry: (p) => ({
      title: 'Your Hostelry plan',
      body: Number(p.days) === 0 ? 'Your plan ends today. Renew to keep making changes.' : `Your plan ends in ${p.days} day(s). Renew to keep using everything.`,
    }),
    access_request: (p) => ({
      title: p.kind === 'renewal' ? 'Renewal request' : 'New Get access request',
      body: `${p.name} · ${p.hostel} · ${p.city}`,
    }),
  },
  ur: {
    dues: (p) => ({
      title: `${p.hostel}: کرایہ باقی`,
      body: `${fmt(p.amount)} وصول کرنے ہیں۔ ${p.overdue} لیٹ، ${p.today} آج۔ دیکھنے کے لیے دبائیں۔`,
    }),
    plan_expiry: (p) => ({
      title: 'آپ کا ہاسٹلری پلان',
      body: Number(p.days) === 0 ? 'آپ کا پلان آج ختم ہو رہا ہے۔ تبدیلیاں جاری رکھنے کے لیے رینیو کریں۔' : `آپ کا پلان ${p.days} دن میں ختم ہو گا۔ رینیو کر لیں۔`,
    }),
    access_request: (p) => ({
      title: p.kind === 'renewal' ? 'رینیول کی درخواست' : 'نئی درخواست',
      body: `${p.name} · ${p.hostel} · ${p.city}`,
    }),
  },
};

const pkHour = () => (new Date().getUTCHours() + 5) % 24;
const inQuiet = (s: Settings) => {
  const h = pkHour();
  if (s.quiet_start === s.quiet_end) return false;
  return s.quiet_start < s.quiet_end ? h >= s.quiet_start && h < s.quiet_end : h >= s.quiet_start || h < s.quiet_end;
};

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_SECRET');
  if (!secret || req.headers.get('x-push-secret') !== secret) return new Response('forbidden', { status: 403 });

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:support@hostelry.pk',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!
  );
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: alerts, error } = await db
    .from('notifications')
    .select('id, user_id, kind, params, link, created_at')
    .is('pushed_at', null)
    .gte('created_at', since)
    .order('created_at')
    .limit(300);
  if (error) return new Response(error.message, { status: 500 });

  const users = [...new Set((alerts ?? []).map((a: Alert) => a.user_id))];
  const [{ data: settings }, { data: subs }] = await Promise.all([
    db.from('notification_settings').select('user_id, quiet_start, quiet_end, language').in('user_id', users),
    db.from('notification_subscriptions').select('id, user_id, endpoint, p256dh, auth').in('user_id', users),
  ]);
  const settingsOf = new Map((settings ?? []).map((s: any) => [s.user_id, s as Settings]));

  let sent = 0, waiting = 0, removed = 0;
  for (const a of (alerts ?? []) as Alert[]) {
    const s: Settings = settingsOf.get(a.user_id) ?? { quiet_start: 22, quiet_end: 8, language: 'en' };
    if (inQuiet(s)) { waiting++; continue; }
    const make = TEXT[s.language === 'ur' ? 'ur' : 'en'][a.kind];
    if (make) {
      const { title, body } = make(a.params ?? {});
      const payload = JSON.stringify({ title, body, url: a.link ?? '/', tag: a.kind });
      for (const sub of (subs ?? []).filter((x: any) => x.user_id === a.user_id)) {
        try {
          await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 6 * 3600 });
          sent++;
        } catch (e: any) {
          // 404 / 410 = this phone no longer accepts alerts (app removed or blocked).
          if (e?.statusCode === 404 || e?.statusCode === 410) {
            await db.from('notification_subscriptions').delete().eq('id', sub.id);
            removed++;
          }
        }
      }
    }
    await db.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', a.id);
  }

  return new Response(JSON.stringify({ sent, waiting, removed }), { headers: { 'Content-Type': 'application/json' } });
});
