import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { WhatsAppIcon } from './AccessShell';

// After the Get access / Renew form is sent: what happens next, in 3 steps.
export default function AccessDone({ whatsapp, renewal = false }: { whatsapp: string | null; renewal?: boolean }) {
  const { t } = useTranslation();
  const steps = renewal
    ? [['verified', 'renewNext1'], ['check_circle', 'renewNext2']]
    : [['verified', 'next1'], ['chat', 'next2'], ['login', 'next3']];

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center px-md py-lg">
      <div className="w-full max-w-sm text-center animate-[fadeUp_.4s_ease-out]">
        <div className="relative w-24 h-24 mx-auto">
          <span className="absolute inset-0 rounded-full bg-success-green/15 animate-ping [animation-iteration-count:2]" />
          <span className="relative w-24 h-24 rounded-full bg-success-green text-white flex items-center justify-center shadow-lg">
            <span className="material-symbols-outlined" style={{ fontSize: 52 }}>check</span>
          </span>
        </div>
        <h1 className="font-headline-md text-headline-md mt-5">{renewal ? t('access.renewSentTitle') : t('access.sentTitle')}</h1>
        <p className="text-body-sm text-on-surface-variant mt-2">{renewal ? t('access.renewSentBody') : t('access.sentBody')}</p>

        <ol className="mt-6 text-start bg-surface-card rounded-2xl custom-shadow p-4 space-y-4">
          {steps.map(([icon, key], i) => (
            <li key={key} className="flex items-start gap-3">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${i === 0 ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{icon}</span>
              </span>
              <span className="text-body-sm pt-1.5">{t(`access.${key}`)}</span>
            </li>
          ))}
        </ol>

        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(t('access.sentWhatsApp'))}`}
            target="_blank"
            rel="noreferrer"
            className="mt-5 w-full h-12 rounded-full bg-[#25D366] text-white font-bold flex items-center justify-center gap-2"
          >
            <WhatsAppIcon size={18} />
            {t('login.chatWhatsApp')}
          </a>
        )}
        <Link to={renewal ? '/' : '/login'} className="mt-3 block py-2 text-body-sm text-primary font-semibold">
          {renewal ? t('access.backToApp') : t('access.backToLogin')}
        </Link>
      </div>
    </div>
  );
}
