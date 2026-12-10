import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { Field, inputCls } from '../components/ui/Field';
import { PhoneInput } from '../components/ui/inputs';
import { collectErrors, formatPhone, normalizePhone, validatePhone, validateRequired } from '../domain/validation';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { saveOwner } from '../lib/settings';
import AppearanceSettings from './settings/AppearanceSettings';
import PaymentAccountsSettings from './settings/PaymentAccountsSettings';
import ReminderTemplatesSettings from './settings/ReminderTemplatesSettings';
import DataSettings from './settings/DataSettings';

export default function ProfilePage() {
  const { hostel, session, signOut, resetPassword } = useAuth();
  const { ownerName, hostelName, phone, isLoading } = useOwnerProfile();
  const email = session?.user?.email ?? '';
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'hostelName' | 'phone', string>>>({});
  const [form, setForm] = useState({ name: '', hostelName: '', phone: '' });

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetStatus, setResetStatus] = useState<'idle' | 'sent' | 'error'>('idle');
  const [resetError, setResetError] = useState<string | null>(null);

  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  useEffect(() => {
    if (!isLoading) setForm({ name: ownerName, hostelName, phone: formatPhone(phone) });
  }, [isLoading, ownerName, hostelName, phone]);

  const startEdit = () => {
    setForm({ name: ownerName, hostelName, phone: formatPhone(phone) });
    setErrors({});
    setEditing(true);
  };

  const saveMut = useMutation({
    mutationFn: () =>
      saveOwner(hostel!.id, { name: form.name.trim(), hostelName: form.hostelName.trim(), phone: normalizePhone(form.phone) }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['owner-profile', hostel!.id] });
      setEditing(false);
    },
    meta: { successMessage: t('profile.saved') },
  });
  const saving = saveMut.isPending;

  const handleSave = () => {
    if (!hostel) return;
    const errs = collectErrors({
      name: validateRequired(form.name, t('profile.ownerName')),
      hostelName: validateRequired(form.hostelName, t('profile.hostelName')),
      phone: validatePhone(form.phone, { required: true }),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) saveMut.mutate();
  };

  const handleChangePassword = async () => {
    if (!email) return;
    setResetting(true);
    setResetStatus('idle');
    const { error } = await resetPassword(email);
    setResetting(false);
    setConfirmingReset(false);
    if (error) { setResetStatus('error'); setResetError(error); } else { setResetStatus('sent'); }
  };

  return (
    <AppLayout title={t('profile.title')}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start max-w-5xl">
        {/* Left column — identity */}
        <div className="space-y-lg">
          <div className="bg-surface-card rounded-2xl p-lg custom-shadow flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-2xl">
              {ownerName?.[0]?.toUpperCase() ?? 'H'}
            </div>
            <p className="font-headline-sm text-headline-sm mt-3">{ownerName || t('common.notSet')}</p>
            <p className="text-body-sm text-on-surface-variant">{hostelName || t('common.notSet')}</p>
            {!editing && (
              <button onClick={startEdit} className="text-xs font-semibold text-primary flex items-center gap-1 mt-3">
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>edit</span>
                {t('profile.edit')}
              </button>
            )}
          </div>

          {editing ? (
            <div className="bg-surface-card rounded-xl p-md custom-shadow space-y-3">
              <Field label={t('profile.ownerName')} error={errors.name}>
                <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label={t('profile.hostelName')} error={errors.hostelName}>
                <input className={inputCls(errors.hostelName)} value={form.hostelName} onChange={(e) => setForm({ ...form, hostelName: e.target.value })} />
              </Field>
              <Field label={t('profile.contactNumber')} error={errors.phone}>
                <PhoneInput value={form.phone} error={errors.phone} onChange={(p) => setForm({ ...form, phone: p })} />
              </Field>
              <div className="flex gap-2 pt-1">
                <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-60">
                  {saving ? t('common.saving') : t('common.save')}
                </button>
                <button onClick={() => setEditing(false)} className="flex-1 py-2.5 bg-surface-container rounded-full font-label-md text-label-md">{t('common.cancel')}</button>
              </div>
            </div>
          ) : (
            <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden divide-y divide-border-subtle">
              <InfoRow icon="person" label={t('profile.ownerName')} value={ownerName || t('common.notSet')} />
              <InfoRow icon="apartment" label={t('profile.hostelName')} value={hostelName || t('common.notSet')} />
              <InfoRow icon="call" label={t('profile.contactNumber')} value={formatPhone(phone) || t('common.notSet')} />
              <InfoRow icon="mail" label={t('profile.email')} value={email || t('common.notSet')} />
            </div>
          )}
        </div>

        {/* Right column — support + account */}
        <div className="space-y-lg">
          <AppearanceSettings />
          <PaymentAccountsSettings />
          <ReminderTemplatesSettings />
          <DataSettings />

          <div>
            <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('nav.support')}</p>
            <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden divide-y divide-border-subtle">
              <LinkRow icon="help" label={t('profile.getHelp')} onClick={() => navigate('/faqs')} />
              <LinkRow icon="description" label={t('profile.terms')} external />
              <LinkRow icon="shield" label={t('profile.privacy')} external />
            </div>
          </div>

          <div>
            <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('profile.account')}</p>

            {resetStatus === 'sent' && <p className="text-body-sm text-success-green bg-success-green/10 px-3 py-2 rounded-lg mb-2">{t('profile.resetSent')}</p>}
            {resetStatus === 'error' && resetError && <p className="text-body-sm text-error bg-error-container/40 px-3 py-2 rounded-lg mb-2">{resetError}</p>}

            <div className="space-y-2">
              {!confirmingReset ? (
                <button onClick={() => setConfirmingReset(true)} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-start">
                  <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>key</span>
                  </div>
                  <span className="flex-1 text-body-sm font-semibold">{t('profile.changePassword')}</span>
                  <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
                </button>
              ) : (
                <div className="bg-surface-card rounded-xl p-md custom-shadow space-y-2.5">
                  <p className="text-body-sm">{t('profile.resetConfirm', { email })}</p>
                  <div className="flex gap-2">
                    <button onClick={handleChangePassword} disabled={resetting} className="flex-1 py-2.5 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-60">
                      {resetting ? t('common.sending') : t('common.send')}
                    </button>
                    <button onClick={() => setConfirmingReset(false)} className="flex-1 py-2.5 bg-surface-container rounded-full font-label-md text-label-md">{t('common.cancel')}</button>
                  </div>
                </div>
              )}

              {!confirmingSignOut ? (
                <button onClick={() => setConfirmingSignOut(true)} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-start">
                  <div className="w-10 h-10 rounded-full bg-error-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-error rtl-flip" style={{ fontSize: 18 }}>logout</span>
                  </div>
                  <span className="flex-1 text-body-sm font-semibold text-error">{t('profile.logOut')}</span>
                </button>
              ) : (
                <div className="bg-surface-card rounded-xl p-md custom-shadow space-y-2.5">
                  <p className="text-body-sm">{t('profile.logOutConfirm')}</p>
                  <div className="flex gap-2">
                    <button onClick={signOut} className="flex-1 py-2.5 bg-error text-on-error rounded-full font-label-md text-label-md">{t('profile.yesLogOut')}</button>
                    <button onClick={() => setConfirmingSignOut(false)} className="flex-1 py-2.5 bg-surface-container rounded-full font-label-md text-label-md">{t('common.cancel')}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5 p-md">
      <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-on-surface-variant">{label}</p>
        <p className="text-body-sm font-semibold truncate">{value}</p>
      </div>
    </div>
  );
}

function LinkRow({ icon, label, onClick, external }: { icon: string; label: string; onClick?: () => void; external?: boolean }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3.5 p-md text-start hover:bg-surface-container-low transition-colors">
      <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{icon}</span>
      </div>
      <span className="flex-1 text-body-sm font-semibold">{label}</span>
      <span className="material-symbols-outlined text-outline-variant shrink-0" style={{ fontSize: 18 }}>
        {external ? 'open_in_new' : <span className="rtl-flip inline-block">chevron_right</span>}
      </span>
    </button>
  );
}