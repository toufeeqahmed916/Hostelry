import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Field, inputCls } from '../../components/ui/Field';
import { PhoneInput } from '../../components/ui/inputs';
import { friendlyError, toast } from '../../components/ui/toast';
import { getPlans, getPlatformSettings, type PlatformSettings } from '../../lib/access';
import { savePlan, savePlatformSettings } from '../../lib/admin';
import type { Plan } from '../../domain/access';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';

// Where clients pay Hostelry, the sales WhatsApp, the live app address, and plan prices.
export default function AdminSettingsTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings });
  const plans = useQuery({ queryKey: ['plans'], queryFn: getPlans });
  const [s, setS] = useState<PlatformSettings>({ salesWhatsapp: null, appUrl: null });
  const [planEdits, setPlanEdits] = useState<Plan[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data) {
      const d = settings.data;
      setS({ ...d, jazzcashNumber: formatPhone(d.jazzcashNumber), easypaisaNumber: formatPhone(d.easypaisaNumber), salesWhatsapp: formatPhone(d.salesWhatsapp) });
    }
  }, [settings.data]);
  useEffect(() => { if (plans.data) setPlanEdits(plans.data); }, [plans.data]);

  const field = (k: keyof PlatformSettings) => ({ value: (s[k] as string | null) ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value }) });

  const save = async () => {
    for (const v of [s.jazzcashNumber, s.easypaisaNumber, s.salesWhatsapp]) {
      const err = v ? validatePhone(v) : null;
      if (err) return toast.error(err);
    }
    if (s.appUrl && !/^https?:\/\/[^\s/]+/.test(s.appUrl)) return toast.error(t('admin.badUrl'));
    setSaving(true);
    try {
      await savePlatformSettings({
        ...s,
        jazzcashNumber: s.jazzcashNumber ? normalizePhone(s.jazzcashNumber) : null,
        easypaisaNumber: s.easypaisaNumber ? normalizePhone(s.easypaisaNumber) : null,
        salesWhatsapp: s.salesWhatsapp ? normalizePhone(s.salesWhatsapp) : null,
      });
      for (const p of planEdits) {
        const old = plans.data?.find((x) => x.id === p.id);
        if (old && JSON.stringify(old) !== JSON.stringify(p)) await savePlan(p);
      }
      toast.success(t('admin.saved'));
      qc.invalidateQueries({ queryKey: ['platform-settings'] });
      qc.invalidateQueries({ queryKey: ['plans'] });
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  const setPlan = (i: number, patch: Partial<Plan>) => setPlanEdits((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const num = (v: string) => (v.replace(/\D/g, '') === '' ? 0 : Number(v.replace(/\D/g, '')));

  return (
    <div className="space-y-md max-w-2xl">
      <section className="bg-surface-card rounded-2xl custom-shadow p-md">
        <h2 className="font-semibold mb-1">{t('admin.yourAccounts')}</h2>
        <p className="text-xs text-on-surface-variant mb-3">{t('admin.yourAccountsHint')}</p>
        <div className="grid sm:grid-cols-2 gap-x-3">
          <Field label="JazzCash"><PhoneInput value={s.jazzcashNumber ?? ''} onChange={(v) => setS({ ...s, jazzcashNumber: v })} /></Field>
          <Field label={t('accounts.accountName')}><input className={inputCls()} {...field('jazzcashName')} /></Field>
          <Field label="Easypaisa"><PhoneInput value={s.easypaisaNumber ?? ''} onChange={(v) => setS({ ...s, easypaisaNumber: v })} /></Field>
          <Field label={t('accounts.accountName')}><input className={inputCls()} {...field('easypaisaName')} /></Field>
          <Field label={t('accounts.bankName')}><input className={inputCls()} {...field('bankName')} /></Field>
          <Field label="IBAN"><input className={inputCls()} dir="ltr" {...field('iban')} /></Field>
          <Field label={t('accounts.accountTitle')}><input className={inputCls()} {...field('accountTitle')} /></Field>
          <Field label="Raast ID"><input className={inputCls()} dir="ltr" {...field('raastId')} /></Field>
        </div>
        <div className="grid sm:grid-cols-2 gap-x-3">
          <Field label={t('admin.salesWhatsapp')} hint={t('admin.salesWhatsappHint')}>
            <PhoneInput value={s.salesWhatsapp ?? ''} onChange={(v) => setS({ ...s, salesWhatsapp: v })} />
          </Field>
          <Field label={t('admin.appUrl')} hint={t('admin.appUrlHint')}>
            <input className={inputCls()} dir="ltr" placeholder="https://hostelry.vercel.app" {...field('appUrl')} />
          </Field>
        </div>
      </section>

      <section className="bg-surface-card rounded-2xl custom-shadow p-md">
        <h2 className="font-semibold mb-1">{t('admin.plans')}</h2>
        <p className="text-xs text-on-surface-variant mb-3">{t('admin.plansHint')}</p>
        <div className="space-y-3">
          {planEdits.map((p, i) => (
            <div key={p.id} className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end border-b border-border-subtle pb-3 last:border-0">
              <Field label={t('common.name')}><input className={inputCls()} value={p.name} onChange={(e) => setPlan(i, { name: e.target.value })} /></Field>
              <Field label={t('admin.pricePerMonth')}><input className={inputCls()} inputMode="numeric" value={p.price} onChange={(e) => setPlan(i, { price: num(e.target.value) })} /></Field>
              <Field label={t('admin.maxBeds')} hint={t('admin.emptyNoLimit')}>
                <input className={inputCls()} inputMode="numeric" value={p.maxBeds ?? ''} onChange={(e) => setPlan(i, { maxBeds: e.target.value.trim() ? num(e.target.value) || null : null })} />
              </Field>
              <Field label={t('admin.maxHostels')}>
                <input className={inputCls()} inputMode="numeric" value={p.maxHostels} onChange={(e) => setPlan(i, { maxHostels: Math.min(20, Math.max(1, num(e.target.value))) })} />
              </Field>
            </div>
          ))}
        </div>
      </section>

      <button onClick={save} disabled={saving} className="w-full py-3.5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-60">
        {saving ? t('common.saving') : t('common.saveChanges')}
      </button>
    </div>
  );
}
