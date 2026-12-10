import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import BrandMark from '../../components/brand/BrandMark';
import LanguageToggle from '../../components/LanguageToggle';
import { Field, inputCls } from '../../components/ui/Field';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { changePassword } from '../../lib/auth';
import { passwordProblem } from '../../domain/access';

// First login: the password sent on WhatsApp was temporary. Pick your own.
export default function SetPassword() {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(pw);
    if (problem) return setError(t(`setPassword.${problem}`));
    if (pw !== pw2) return setError(t('setPassword.noMatch'));
    setSaving(true);
    setError(null);
    try {
      await changePassword(pw);
      toast.success(t('setPassword.done'));
    } catch (err) {
      const m = err instanceof Error ? err.message.toLowerCase() : '';
      setError(m.includes('different from the old') || m.includes('same') ? t('setPassword.same') : t('errors.generic'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm relative">
      <LanguageToggle className="absolute top-4 end-4 bg-surface-card text-on-surface custom-shadow" />
      <div className="w-full max-w-sm bg-surface-card rounded-2xl p-lg custom-shadow">
        <div className="text-center mb-md">
          <BrandMark className="w-12 h-12 mx-auto mb-3" />
          <h1 className="font-headline-sm text-headline-sm">{t('setPassword.title')}</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">{t('setPassword.subtitle')}</p>
        </div>
        <form noValidate onSubmit={submit}>
          <Field label={t('setPassword.new')} hint={t('setPassword.rule')}>
            <input className={inputCls(error)} type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </Field>
          <Field label={t('setPassword.again')} error={error}>
            <input className={inputCls(error)} type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-body-sm mb-3">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
            {t('login.showPassword')}
          </label>
          <button type="submit" disabled={saving} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-bold disabled:opacity-60">
            {saving ? t('common.saving') : t('setPassword.save')}
          </button>
        </form>
        <button onClick={signOut} className="mt-3 w-full text-body-sm text-on-surface-variant">{t('profile.logOut')}</button>
      </div>
    </div>
  );
}
