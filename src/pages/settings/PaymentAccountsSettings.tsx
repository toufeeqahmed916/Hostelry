import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Field, inputClass } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { useCollectionSettings } from '../../hooks/useReminders';
import { savePaymentAccounts } from '../../lib/organization';
import type { PaymentAccounts } from '../../domain/reminders';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';

type Form = Required<{ [K in keyof PaymentAccounts]: string }>;

const toForm = (a: PaymentAccounts): Form => ({
  jazzcashNumber: formatPhone(a.jazzcashNumber ?? ''),
  jazzcashName: a.jazzcashName ?? '',
  easypaisaNumber: formatPhone(a.easypaisaNumber ?? ''),
  easypaisaName: a.easypaisaName ?? '',
  bankName: a.bankName ?? '',
  iban: a.iban ?? '',
  accountTitle: a.accountTitle ?? '',
  raastId: a.raastId ?? '',
});

// Pakistani IBAN: PK + 2 check digits + 4-letter bank code + 16 digits = 24 characters.
const IBAN_RE = /^PK\d{2}[A-Z]{4}\d{16}$/;

// Where tenants send rent. Shown in every WhatsApp reminder (and receipts later).
export default function PaymentAccountsSettings() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const qc = useQueryClient();
  const orgId = hostel?.organizationId ?? null;
  const settings = useCollectionSettings();
  const [form, setForm] = useState<Form>(toForm({}));
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});

  useEffect(() => {
    if (settings.data) setForm(toForm(settings.data.accounts));
  }, [settings.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      savePaymentAccounts(orgId!, {
        ...form,
        jazzcashNumber: normalizePhone(form.jazzcashNumber),
        easypaisaNumber: normalizePhone(form.easypaisaNumber),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collection-settings', orgId] }),
    meta: { successMessage: t('settings.saved') },
  });

  if (!orgId) return null;

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const save = () => {
    const iban = form.iban.replace(/\s+/g, '').toUpperCase();
    const errs: typeof errors = {};
    const jc = validatePhone(form.jazzcashNumber);
    const ep = validatePhone(form.easypaisaNumber);
    if (jc) errs.jazzcashNumber = jc;
    if (ep) errs.easypaisaNumber = ep;
    if (iban && !IBAN_RE.test(iban)) errs.iban = t('accounts.ibanInvalid');
    setErrors(errs);
    if (Object.keys(errs).length === 0) saveMut.mutate();
  };

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('accounts.title')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md">
        <p className="text-xs text-on-surface-variant mb-3">{t('accounts.hint')}</p>

        <div className="grid grid-cols-2 gap-2">
          <Field label={t('accounts.jazzcashNumber')} error={errors.jazzcashNumber}>
            <input className={inputClass} type="tel" inputMode="tel" placeholder="0300-1234567" value={form.jazzcashNumber} onChange={set('jazzcashNumber')} />
          </Field>
          <Field label={t('accounts.accountName')}>
            <input className={inputClass} value={form.jazzcashName} onChange={set('jazzcashName')} />
          </Field>
          <Field label={t('accounts.easypaisaNumber')} error={errors.easypaisaNumber}>
            <input className={inputClass} type="tel" inputMode="tel" placeholder="0300-1234567" value={form.easypaisaNumber} onChange={set('easypaisaNumber')} />
          </Field>
          <Field label={t('accounts.accountName')}>
            <input className={inputClass} value={form.easypaisaName} onChange={set('easypaisaName')} />
          </Field>
        </div>

        <Field label={t('accounts.bankName')}>
          <input className={inputClass} placeholder="Meezan Bank" value={form.bankName} onChange={set('bankName')} />
        </Field>
        <Field label={t('accounts.iban')} error={errors.iban}>
          <input className={inputClass} dir="ltr" autoCapitalize="characters" placeholder="PK36MEZN0001234567890123" value={form.iban} onChange={set('iban')} />
        </Field>
        <Field label={t('accounts.accountTitle')}>
          <input className={inputClass} value={form.accountTitle} onChange={set('accountTitle')} />
        </Field>
        <Field label={t('accounts.raastId')} hint={t('accounts.raastHint')}>
          <input className={inputClass} value={form.raastId} onChange={set('raastId')} />
        </Field>

        <button
          onClick={save}
          disabled={saveMut.isPending || settings.isLoading}
          className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50"
        >
          {saveMut.isPending ? t('common.saving') : t('common.saveChanges')}
        </button>
      </div>
    </div>
  );
}
