import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '../../components/ui/toast';
import type { PayMethod, PlatformSettings } from '../../lib/access';
import { formatPhone } from '../../domain/validation';
import { IconInput } from './AccessShell';

// Pay step: pick how you paid (tiles), see where to send it (copy button),
// then the transaction ID and a screenshot. Used by Get access and Renew.
export interface ProofValue {
  method: PayMethod | '';
  tid: string;
  file: File | null;
}

const TILE: Record<PayMethod, { label: string; icon: string; tone: string }> = {
  jazzcash: { label: 'JazzCash', icon: 'smartphone', tone: 'from-red-500 to-orange-500' },
  easypaisa: { label: 'Easypaisa', icon: 'phone_iphone', tone: 'from-emerald-500 to-green-600' },
  bank: { label: 'Bank', icon: 'account_balance', tone: 'from-sky-500 to-blue-600' },
  raast: { label: 'Raast', icon: 'bolt', tone: 'from-violet-500 to-fuchsia-500' },
};

export const accountsFor = (a: PlatformSettings | undefined) => {
  const list: { method: PayMethod; number: string; name: string }[] = [];
  if (a?.jazzcashNumber) list.push({ method: 'jazzcash', number: formatPhone(a.jazzcashNumber), name: a.jazzcashName ?? '' });
  if (a?.easypaisaNumber) list.push({ method: 'easypaisa', number: formatPhone(a.easypaisaNumber), name: a.easypaisaName ?? '' });
  if (a?.iban) list.push({ method: 'bank', number: a.iban, name: [a.bankName, a.accountTitle].filter(Boolean).join(' · ') });
  if (a?.raastId) list.push({ method: 'raast', number: a.raastId, name: a.accountTitle ?? '' });
  return list;
};

export default function PaymentProof({
  accounts, value, onChange, errors,
}: {
  accounts: PlatformSettings | undefined;
  value: ProofValue;
  onChange: (v: ProofValue) => void;
  errors: { method?: string | null; file?: string | null };
}) {
  const { t } = useTranslation();
  const list = accountsFor(accounts);
  const chosen = list.find((a) => a.method === value.method);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!value.file || !value.file.type.startsWith('image/')) return setPreview(null);
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value.file]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/[-\s]/g, ''));
      toast.success(t('access.copied'));
    } catch { /* old phone: the number is on screen */ }
  };

  return (
    <div>
      {list.length === 0 ? (
        <p className="text-body-sm text-on-surface-variant bg-surface-card rounded-2xl p-4 mb-4">{t('access.noAccountsYet')}</p>
      ) : (
        <>
          <p className="text-xs font-semibold text-on-surface-variant mb-2 ms-1">{t('access.payWith')}</p>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t('access.payWith')}>
            {list.map((a) => {
              const on = a.method === value.method;
              const tile = TILE[a.method];
              return (
                <button
                  key={a.method}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onChange({ ...value, method: a.method })}
                  className={`relative flex items-center gap-2.5 p-3 rounded-2xl border-2 text-start transition-all ${on ? 'border-primary bg-surface-card shadow-md' : 'border-transparent bg-surface-card custom-shadow'}`}
                >
                  <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${tile.tone} text-white flex items-center justify-center shrink-0`}>
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{tile.icon}</span>
                  </span>
                  <span className="font-semibold text-body-sm">{a.method === 'bank' ? t('access.bank') : tile.label}</span>
                  {on && <span className="material-symbols-outlined absolute top-1.5 end-1.5 text-primary" style={{ fontSize: 16, fontVariationSettings: "'FILL' 1" }}>check_circle</span>}
                </button>
              );
            })}
          </div>
          {errors.method && <p role="alert" className="text-xs text-error mt-1.5 ms-1">{errors.method}</p>}

          {chosen && (
            <div className="mt-3 rounded-2xl bg-inverse-surface text-inverse-on-surface p-4 flex items-center gap-3 animate-[fadeUp_.25s_ease-out]">
              <div className="flex-1 min-w-0">
                <p className="text-[11px] uppercase tracking-wider opacity-70">{t('access.sendTo')}</p>
                <p className="font-mono text-lg font-bold truncate" dir="ltr">{chosen.number}</p>
                {chosen.name && <p className="text-xs opacity-80 truncate">{chosen.name}</p>}
              </div>
              <button type="button" onClick={() => copy(chosen.number)} className="h-9 px-3 rounded-full bg-white/15 text-xs font-bold flex items-center gap-1">
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>content_copy</span>
                {t('access.copy')}
              </button>
            </div>
          )}
        </>
      )}

      <div className="mt-4">
        <IconInput icon="tag" label={t('access.tid')} hint={t('access.tidHint')} value={value.tid} inputMode="numeric" maxLength={60} onChange={(e) => onChange({ ...value, tid: e.target.value })} />
      </div>

      <p className="text-xs font-semibold text-on-surface-variant mb-1.5 ms-1">{t('access.screenshot')}</p>
      <label className={`flex items-center gap-3 rounded-2xl border-2 border-dashed p-3 cursor-pointer bg-surface-card ${errors.file ? 'border-error' : 'border-outline-variant'}`}>
        {preview ? (
          <img src={preview} alt="" className="w-14 h-14 rounded-xl object-cover" />
        ) : (
          <span className="w-14 h-14 rounded-xl bg-surface-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-surface-variant">{value.file ? 'picture_as_pdf' : 'add_photo_alternate'}</span>
          </span>
        )}
        <span className="flex-1 min-w-0">
          <span className="block text-body-sm font-semibold truncate">{value.file ? value.file.name : t('access.chooseScreenshot')}</span>
          <span className="block text-xs text-on-surface-variant">{value.file ? t('access.tapToChange') : t('access.screenshotHint')}</span>
        </span>
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => onChange({ ...value, file: e.target.files?.[0] ?? null })} />
      </label>
      {errors.file && <p role="alert" className="text-xs text-error mt-1.5 ms-1">{errors.file}</p>}
    </div>
  );
}
