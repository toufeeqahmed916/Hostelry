import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { signInWithPassword } from '../../lib/auth';
import { friendlyAuthError, useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import HostelryLogo from '../../components/brand/HostelryLogo';
import LanguageToggle from '../../components/LanguageToggle';

// Pre-filled message for the "Chat on WhatsApp" purchase CTA.
const SALES_WHATSAPP_NUMBER = '923243633449'; // 03243633449 in international format

export default function Login() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { resetPassword } = useAuth();
  const confirm = useConfirm();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const salesWhatsAppLink = `https://wa.me/${SALES_WHATSAPP_NUMBER}?text=${encodeURIComponent(t('login.salesMessage'))}`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const error = await signInWithPassword(identifier, password);
    setLoading(false);
    if (error) {
      setError(friendlyAuthError(error));
      return;
    }
    navigate('/');
  };

  // Sends a password-reset email. The message is the same whether or not
  // the email has an account, so this form can't be used to find out
  // which emails belong to Hostelry clients.
  const handleForgot = async () => {
    if (!identifier.trim()) {
      setError(t('login.typeEmailFirst'));
      return;
    }
    if (!(await confirm({ title: t('login.resetTitle'), message: t('login.resetMessage', { email: identifier.trim() }), confirmLabel: t('login.sendLink') }))) return;
    setSendingReset(true);
    setError(null);
    setInfo(null);
    const { error: resetError } = await resetPassword(identifier);
    setSendingReset(false);
    if (resetError) setError(resetError);
    else setInfo(t('login.resetSent'));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm py-lg relative">
      <LanguageToggle className="absolute top-4 end-4 bg-surface-card text-on-surface custom-shadow" />
      <main className="w-full max-w-[440px] flex flex-col items-center">
        {/* Logo */}
        <div className="mb-lg flex flex-col items-center">
          <div className="w-20 h-20 rounded-2xl bg-surface-card text-on-surface custom-shadow flex items-center justify-center mb-4">
            <HostelryLogo className="w-14 h-14" />
          </div>
          <h1 className="font-display-lg text-display-lg text-primary text-center">Hostelry</h1>
          <p className="font-body-md text-body-md text-secondary text-center mt-2">{t('login.tagline')}</p>
        </div>

        {/* Login card */}
        <div className="bg-surface-card w-full rounded-2xl p-lg custom-shadow border border-border-subtle">
          <form className="space-y-md" onSubmit={handleSubmit}>
            {error && <p className="text-body-sm text-error bg-error-container/40 px-3 py-2.5 rounded-xl">{error}</p>}
            {info && <p className="text-body-sm text-success-green bg-success-green/10 px-3 py-2.5 rounded-xl">{info}</p>}

            <div className="space-y-xs">
              <label className="font-label-md text-label-md text-on-surface-variant px-1" htmlFor="identifier">
                {t('login.email')}
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 start-4 flex items-center pointer-events-none text-secondary">
                  <span className="material-symbols-outlined">person</span>
                </div>
                <input
                  id="identifier"
                  name="identifier"
                  type="email"
                  required
                  autoComplete="email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t('login.emailPlaceholder')}
                  className="w-full bg-surface-card border border-border-subtle rounded-lg py-4 ps-12 pe-4 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="space-y-xs">
              <div className="flex justify-between items-center px-1">
                <label className="font-label-md text-label-md text-on-surface-variant" htmlFor="password">
                  {t('login.password')}
                </label>
                <button type="button" onClick={handleForgot} disabled={sendingReset} className="font-label-md text-label-md text-primary hover:underline disabled:opacity-60">
                  {sendingReset ? t('common.sending') : t('login.forgot')}
                </button>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 start-4 flex items-center pointer-events-none text-secondary">
                  <span className="material-symbols-outlined">lock</span>
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-surface-card border border-border-subtle rounded-lg py-4 ps-12 pe-12 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                  className="absolute inset-y-0 end-4 flex items-center text-secondary hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined">{showPassword ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary rounded-full py-4 font-body-lg text-body-lg font-bold hover:opacity-90 active:scale-[0.98] transition-all duration-200 mt-2 disabled:opacity-60"
            >
              {loading ? t('login.signingIn') : t('login.signIn')}
            </button>
          </form>
        </div>

        {/* Footer: no self-signup — direct people to buy via WhatsApp */}
        <div className="mt-lg text-center space-y-md w-full">
          <p className="font-body-sm text-body-sm text-on-surface-variant">{t('login.noAccount')}</p>
          <a
            href={salesWhatsAppLink}
            target="_blank"
            rel="noreferrer"
            className="w-full border border-primary text-primary rounded-full py-4 font-body-lg text-body-lg font-bold flex items-center justify-center gap-3 hover:bg-surface-container-low transition-colors active:scale-[0.98] duration-200"
          >
            <span className="material-symbols-outlined">chat_bubble</span>
            {t('login.chatWhatsApp')}
          </a>
        </div>
      </main>
    </div>
  );
}
