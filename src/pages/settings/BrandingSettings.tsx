import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Field, inputClass, inputCls } from '../../components/ui/Field';
import { PhoneInput } from '../../components/ui/inputs';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { useBrand } from '../../contexts/BrandContext';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';
import { forgetBrand } from '../../lib/receipts';
import { appLink, claimAppLink, getBrandSettings, saveBranding, uploadLogo } from '../../lib/branding';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';

const COLORS = ['#111827', '#0f766e', '#1d4ed8', '#7c3aed', '#be123c', '#c2410c', '#15803d', '#0e7490'];

// "Your app": the link, name, logo, colour and contact details tenants see.
export default function BrandingSettings() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const { reload } = useBrand();
  const qc = useQueryClient();
  const orgId = hostel?.organizationId ?? null;
  const install = useInstallPrompt();
  const q = useQuery({ queryKey: ['brand-settings', orgId], queryFn: () => getBrandSettings(orgId!), enabled: !!orgId });
  const [f, setF] = useState({ displayName: '', color: null as string | null, phone: '', whatsapp: '', address: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState('');
  const [slugError, setSlugError] = useState<string | null>(null);

  useEffect(() => {
    if (!q.data) return;
    setF({
      displayName: q.data.displayName,
      color: q.data.color,
      phone: formatPhone(q.data.contactPhone ?? ''),
      whatsapp: formatPhone(q.data.contactWhatsapp ?? ''),
      address: q.data.address ?? '',
    });
  }, [q.data]);

  const done = () => {
    qc.invalidateQueries({ queryKey: ['brand-settings', orgId] });
    forgetBrand(); // receipts and the vacancy card use the new name / logo straight away
    qc.invalidateQueries({ queryKey: ['brand'] });
    reload();
  };

  const save = useMutation({
    mutationFn: () =>
      saveBranding(orgId!, {
        displayName: f.displayName,
        color: f.color,
        contactPhone: normalizePhone(f.phone) || null,
        contactWhatsapp: normalizePhone(f.whatsapp) || null,
        address: f.address,
      }),
    onSuccess: done,
    meta: { successMessage: t('brand.saved') },
  });
  const logo = useMutation({ mutationFn: (file: File) => uploadLogo(orgId!, file), onSuccess: done, meta: { successMessage: t('brand.logoSaved') } });
  const claim = useMutation({
    mutationFn: () => claimAppLink(slug.trim().toLowerCase()),
    onSuccess: (err) => {
      if (err) setSlugError(t(`brand.linkErrors.${err}`));
      else { setSlugError(null); done(); toast.success(t('brand.linkSaved')); }
    },
  });

  if (!orgId) return null;

  const submit = () => {
    const e: Record<string, string> = {};
    const p = validatePhone(f.phone);
    const w = validatePhone(f.whatsapp);
    if (p) e.phone = p;
    if (w) e.whatsapp = w;
    if (f.displayName.trim().length < 2) e.displayName = t('brand.nameNeeded');
    setErrors(e);
    if (Object.keys(e).length === 0) save.mutate();
  };

  const link = q.data?.slug ? appLink(q.data.slug) : null;
  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); toast.success(t('receipt.linkCopied')); } catch { toast.error(t('errors.generic')); }
  };

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('brand.title')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md space-y-4">
        <p className="text-xs text-on-surface-variant">{t('brand.hint')}</p>

        {/* App link */}
        <div>
          <p className="text-body-sm font-semibold mb-1">{t('brand.link')}</p>
          {link ? (
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate text-xs bg-surface-container-low rounded-lg px-3 py-2.5" dir="ltr">{link}</code>
              <button onClick={copy} className="px-3 py-2 rounded-full bg-surface-container text-xs font-semibold">{t('receipt.copyLink')}</button>
            </div>
          ) : (
            <>
              <div className="flex gap-2" dir="ltr">
                <input
                  className={`${inputCls(slugError)} flex-1`}
                  value={slug}
                  placeholder="alhamd"
                  onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); setSlugError(null); }}
                  maxLength={30}
                />
                <button onClick={() => claim.mutate()} disabled={slug.length < 3 || claim.isPending} className="px-4 rounded-full bg-primary text-on-primary text-xs font-semibold disabled:opacity-50">
                  {t('brand.linkPick')}
                </button>
              </div>
              {slugError ? <p className="text-xs text-error mt-1">{slugError}</p> : <p className="text-xs text-on-surface-variant mt-1">{t('brand.linkHint')}</p>}
            </>
          )}
        </div>

        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-xl bg-surface-container overflow-hidden flex items-center justify-center shrink-0">
            {q.data?.logoUrl ? <img src={q.data.logoUrl} alt="" className="w-full h-full object-contain bg-white" /> : <span className="material-symbols-outlined text-on-surface-variant">image</span>}
          </div>
          <div className="flex-1">
            <p className="text-body-sm font-semibold">{t('brand.logo')}</p>
            <p className="text-xs text-on-surface-variant">{t('brand.logoHint')}</p>
          </div>
          <label className="px-3 py-2 rounded-full bg-surface-container text-xs font-semibold cursor-pointer">
            {logo.isPending ? t('common.saving') : q.data?.logoUrl ? t('brand.change') : t('brand.upload')}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={logo.isPending} onChange={(e) => { const file = e.target.files?.[0]; if (file) logo.mutate(file); e.target.value = ''; }} />
          </label>
        </div>

        <Field label={t('brand.appName')} error={errors.displayName}>
          <input className={inputCls(errors.displayName)} value={f.displayName} maxLength={40} onChange={(e) => setF({ ...f, displayName: e.target.value })} />
        </Field>

        <Field label={t('brand.color')}>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                onClick={() => setF({ ...f, color: c })}
                className={`w-8 h-8 rounded-full ring-offset-2 ring-offset-surface-card ${f.color?.toLowerCase() === c ? 'ring-2 ring-on-surface' : ''}`}
                style={{ background: c }}
              />
            ))}
            <input type="color" aria-label={t('brand.customColor')} value={f.color ?? '#111827'} onChange={(e) => setF({ ...f, color: e.target.value })} className="w-8 h-8 rounded-full border-0 bg-transparent p-0" />
          </div>
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label={t('brand.phone')} error={errors.phone}>
            <PhoneInput value={f.phone} error={errors.phone} onChange={(phone) => setF({ ...f, phone })} />
          </Field>
          <Field label={t('brand.whatsapp')} error={errors.whatsapp}>
            <PhoneInput value={f.whatsapp} error={errors.whatsapp} onChange={(whatsapp) => setF({ ...f, whatsapp })} />
          </Field>
        </div>
        <Field label={t('brand.address')}>
          <input className={inputClass} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        </Field>

        <button onClick={submit} disabled={save.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-semibold disabled:opacity-50">
          {save.isPending ? t('common.saving') : t('common.saveChanges')}
        </button>

        {install.canInstall && (
          <button onClick={install.prompt} className="w-full py-3 rounded-full border border-primary text-primary font-semibold flex items-center justify-center gap-2">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>install_mobile</span>
            {t('brand.install')}
          </button>
        )}
      </div>
    </div>
  );
}
