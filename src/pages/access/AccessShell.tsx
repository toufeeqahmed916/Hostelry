import { InputHTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../../components/LanguageToggle';

// Frame for the Get access / Renew screens: a small top bar (back, step dots,
// WhatsApp), the screen itself, and one big button fixed at the bottom so the
// next step is always in reach of the thumb.
export default function AccessShell({
  onBack, step, steps, whatsapp, title, children, footer,
}: {
  onBack?: () => void;
  step?: number;
  steps?: number;
  whatsapp?: string | null;
  title?: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur">
        <div className="max-w-md mx-auto h-14 px-sm flex items-center gap-2">
          {onBack ? (
            <button onClick={onBack} aria-label={t('common.back')} className="w-10 h-10 rounded-full bg-surface-card custom-shadow flex items-center justify-center">
              <span className="material-symbols-outlined rtl:rotate-180" style={{ fontSize: 20 }}>arrow_back</span>
            </button>
          ) : (
            <span className="w-10" />
          )}
          <div className="flex-1 flex justify-center">
            {steps ? (
              <ol className="flex items-center gap-1.5" aria-label={t('access.stepOf', { step: (step ?? 0) + 1, total: steps })}>
                {Array.from({ length: steps }, (_, i) => (
                  <li key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-6 bg-primary' : i < (step ?? 0) ? 'w-1.5 bg-primary' : 'w-1.5 bg-outline-variant'}`} />
                ))}
              </ol>
            ) : (
              title && <span className="font-semibold text-body-md">{title}</span>
            )}
          </div>
          {whatsapp ? (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t('access.whatsappMessage'))}`}
              target="_blank"
              rel="noreferrer"
              className="h-9 ps-2.5 pe-3 rounded-full bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <WhatsAppIcon />
              {t('access.chat')}
            </a>
          ) : (
            <LanguageToggle className="bg-surface-card text-on-surface custom-shadow" />
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-md pb-36 animate-[fadeUp_.35s_ease-out]">{children}</main>

      <footer className="fixed bottom-0 inset-x-0 z-20 bg-gradient-to-t from-background via-background to-background/0 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto px-md">{footer}</div>
      </footer>
    </div>
  );
}

export function WhatsAppIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4C2.7 15.6 2.2 13.8 2.2 12 2.2 6.6 6.6 2.2 12 2.2S21.8 6.6 21.8 12 17.4 21.8 12 21.8zM12 0C5.4 0 0 5.4 0 12c0 2.1.6 4.2 1.6 6L0 24l6.2-1.6c1.8 1 3.8 1.5 5.8 1.5 6.6 0 12-5.4 12-12S18.6 0 12 0z" />
    </svg>
  );
}

// Input with an icon inside, like modern sign-up forms.
export function IconInput({
  icon, label, error, hint, children, ...rest
}: InputHTMLAttributes<HTMLInputElement> & { icon: string; label: string; error?: string | null; hint?: string; children?: ReactNode }) {
  return (
    <div className="mb-3.5">
      <label className="block text-xs font-semibold text-on-surface-variant mb-1.5 ms-1">{label}</label>
      <div
        className={`flex items-center gap-2.5 h-[52px] px-3.5 rounded-2xl bg-surface-card border transition-colors focus-within:border-primary ${
          error ? 'border-error' : 'border-border-subtle'
        }`}
      >
        <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 20 }}>{icon}</span>
        {children ?? <input className="flex-1 min-w-0 bg-transparent outline-none text-body-md" aria-invalid={!!error} {...rest} />}
      </div>
      {error ? <p role="alert" className="text-xs text-error mt-1 ms-1">{error}</p> : hint ? <p className="text-xs text-on-surface-variant mt-1 ms-1">{hint}</p> : null}
    </div>
  );
}
