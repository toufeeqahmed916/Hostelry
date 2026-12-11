import { useEffect, useState } from 'react';
import { UserError } from '../../lib/errors';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { Segmented } from '../../components/ui/kit';
import { Field, inputCls } from '../../components/ui/Field';
import { PhoneInput } from '../../components/ui/inputs';
import { friendlyError, toast } from '../../components/ui/toast';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { getPlans, getPlatformSettings } from '../../lib/access';
import { extendPlan, makeLifetime, seedDemo, setOrgSlug, setOrgStatus, updateOrgBranding, type OrgRow } from '../../lib/admin';
import { MONTH_OPTIONS } from '../../domain/access';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';
import { formatDate } from '../../utils/format';
import { StatusBadge } from './ClientsTab';
import { ownerLink } from './ApprovedSheet';

// One client: plan and expiry, open / read-only / suspend, app link, branding, demo data.
export default function ClientDetail({ org: o, onClose }: { org: OrgRow | null; onClose: () => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const plans = useQuery({ queryKey: ['plans'], queryFn: getPlans, staleTime: 10 * 60_000 });
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });
  const [months, setMonths] = useState(1);
  const [plan, setPlan] = useState('');
  const [slug, setSlug] = useState('');
  const [b, setB] = useState({ name: '', color: '', whatsapp: '', address: '', powered: true });
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'plan' | 'access' | 'brand'>('plan');

  useEffect(() => {
    if (!o) return;
    setPlan(o.plan ?? '');
    setSlug(o.slug ?? '');
    setB({ name: o.displayName ?? o.name, color: o.primaryColor ?? '', whatsapp: formatPhone(o.contactWhatsapp), address: o.address ?? '', powered: o.showPoweredBy });
  }, [o?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!o) return null;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      await qc.invalidateQueries({ queryKey: ['admin-orgs'] });
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const status = async (s: 'active' | 'suspended' | 'read_only') => {
    if (s !== 'active' && !(await confirm({ title: t(`admin.confirm.${s}Title`), message: t(`admin.confirm.${s}Message`), danger: true }))) return;
    run(() => setOrgStatus(o.id, s), t('admin.saved'));
  };

  const saveSlug = () =>
    run(async () => {
      const err = await setOrgSlug(o.id, slug);
      if (err) throw new UserError(t(`brand.linkErrors.${err}`));
    }, t('admin.saved'));

  const saveBrand = () => {
    if (b.whatsapp && validatePhone(b.whatsapp)) return toast.error(validatePhone(b.whatsapp)!);
    if (b.color && !/^#[0-9a-fA-F]{6}$/.test(b.color)) return toast.error(t('admin.badColor'));
    run(
      () => updateOrgBranding(o.id, { displayName: b.name, color: b.color || null, contactWhatsapp: b.whatsapp ? normalizePhone(b.whatsapp) : null, address: b.address, showPoweredBy: b.powered }),
      t('admin.saved'),
    );
  };

  const demo = async () => {
    if (!(await confirm({ title: t('admin.demoTitle'), message: t('admin.demoMessage') }))) return;
    setBusy(true);
    try {
      const n = await seedDemo(o.id);
      toast.success(t('admin.demoDone', { count: n }));
      qc.invalidateQueries({ queryKey: ['admin-orgs'] });
    } catch (e) {
      toast.error(e instanceof Error && e.message === 'not_empty' ? t('admin.demoNotEmpty') : friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const phone = o.contactWhatsapp || o.ownerPhone;
  const link = ownerLink(settings.data?.appUrl ?? null, o.slug);

  const pill = (danger?: boolean) => `py-2.5 rounded-full text-body-sm font-semibold disabled:opacity-40 ${danger ? 'bg-tint-red text-error' : 'bg-surface-container'}`;

  return (
    <Modal open onClose={onClose} title={o.displayName || o.name}>
      {/* Summary: status, plan, size and one-tap contact */}
      <div className="rounded-3xl bg-gradient-to-br from-zinc-900 to-zinc-700 text-white p-md mb-md">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge o={o} />
          <span className="text-[11px] opacity-75 truncate" dir="ltr">{o.ownerEmail}</span>
        </div>
        <p className="font-bold text-body-lg mt-2">{o.plan ?? t('admin.noPlan')}</p>
        <p className="text-xs opacity-80">{o.planExpiresAt ? t('renew.ends', { date: formatDate(o.planExpiresAt) }) : o.plan === 'lifetime' ? t('settingsHub.forever') : '-'}</p>
        <div className="grid grid-cols-3 gap-2 mt-3 text-center">
          {[[o.hostels, t('admin.summary.hostels')], [o.beds, t('rooms.beds')], [o.tenants, t('nav.tenants')]].map(([n, l]) => (
            <div key={String(l)} className="rounded-2xl bg-white/10 py-2">
              <p className="font-bold">{n}</p>
              <p className="text-[10px] opacity-75">{l}</p>
            </div>
          ))}
        </div>
        {phone && (
          <a href={`https://wa.me/${phone}?text=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer" className="mt-3 py-2.5 rounded-full bg-success-green text-white text-body-sm font-semibold flex items-center justify-center gap-1.5">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>{t('common.whatsapp')}
          </a>
        )}
      </div>

      <div className="mb-md">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { key: 'plan', label: t('access.plan'), icon: 'workspace_premium' },
            { key: 'access', label: t('admin.access'), icon: 'lock_open' },
            { key: 'brand', label: t('admin.branding'), icon: 'palette' },
          ]}
        />
      </div>

      <div key={tab} className="animate-[fadeUp_.25s_ease-out]">
        {tab === 'plan' && (
          <>
            {(o.plan !== 'lifetime' || o.planExpiresAt) && (
              <button
                disabled={busy}
                onClick={async () => { if (await confirm({ title: t('admin.makeLifetimeTitle'), message: t('admin.makeLifetimeMessage') })) run(() => makeLifetime(o.id), t('admin.saved')); }}
                className="w-full mb-md py-3 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>workspace_premium</span>
                {t('admin.makeLifetime')}
              </button>
            )}
            <h3 className="font-semibold text-body-sm mb-2">{t('admin.extend')}</h3>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <select className={inputCls()} value={plan} onChange={(e) => setPlan(e.target.value)} aria-label={t('access.plan')}>
                <option value="">{t('admin.keepPlan')}</option>
                {plans.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select className={inputCls()} value={months} onChange={(e) => setMonths(Number(e.target.value))} aria-label={t('access.months')}>
                {MONTH_OPTIONS.map((m) => <option key={m} value={m}>{t('access.monthsCount', { count: m })}</option>)}
              </select>
            </div>
            <button disabled={busy} onClick={() => run(() => extendPlan(o.id, months, plan || null), t('admin.extended'))} className="w-full py-3 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">
              {t('admin.extendButton')}
            </button>
            {o.tenants === 0 && o.beds === 0 && (
              <button disabled={busy} onClick={demo} className="w-full mt-2 py-3 rounded-full bg-surface-container font-semibold text-body-sm flex items-center justify-center gap-2">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>science</span>
                {t('admin.demoButton')}
              </button>
            )}
          </>
        )}

        {tab === 'access' && (
          <>
            <div className="grid grid-cols-3 gap-2 mb-md">
              <button disabled={busy || o.status === 'active'} onClick={() => status('active')} className={pill()}>{t('admin.open')}</button>
              <button disabled={busy || o.status === 'read_only'} onClick={() => status('read_only')} className={pill()}>{t('admin.readOnly')}</button>
              <button disabled={busy || o.status === 'suspended'} onClick={() => status('suspended')} className={pill(true)}>{t('admin.suspend')}</button>
            </div>
            <Field label={t('access.appLink')}>
              <div className="flex gap-2" dir="ltr">
                <input className={inputCls()} value={slug} maxLength={30} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
                <button disabled={busy} onClick={saveSlug} className="px-4 rounded-xl bg-surface-container font-semibold">{t('common.save')}</button>
              </div>
            </Field>
            <p className="text-xs text-on-surface-variant break-all" dir="ltr">{link}</p>
          </>
        )}

        {tab === 'brand' && (
          <>
            <Field label={t('brand.appName')}><input className={inputCls()} value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('brand.color')}>
                <div className="flex gap-2 items-center">
                  <input type="color" value={b.color || '#111827'} onChange={(e) => setB({ ...b, color: e.target.value })} className="w-10 h-10 rounded shrink-0" aria-label={t('brand.color')} />
                  <input className={inputCls()} dir="ltr" value={b.color} onChange={(e) => setB({ ...b, color: e.target.value })} />
                </div>
              </Field>
              <Field label={t('brand.whatsapp')}><PhoneInput value={b.whatsapp} onChange={(v) => setB({ ...b, whatsapp: v })} /></Field>
            </div>
            <Field label={t('brand.address')}><input className={inputCls()} value={b.address} onChange={(e) => setB({ ...b, address: e.target.value })} /></Field>
            <label className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container-low px-3 py-3 text-body-sm mb-3">
              {t('admin.showPoweredBy')}
              <input type="checkbox" className="w-5 h-5" checked={b.powered} onChange={(e) => setB({ ...b, powered: e.target.checked })} />
            </label>
            <button disabled={busy} onClick={saveBrand} className="w-full py-3 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">{t('admin.saveBranding')}</button>
          </>
        )}
      </div>
    </Modal>
  );
}
