import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';

const SUPPORT_NUMBER = '923243633449';
const SUPPORT_EMAIL = 'hostelryapp@gmail.com';

const whatsappLink = (message: string) => `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(message)}`;
const mailtoLink = (subject: string, body: string) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export default function SupportPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const canSubmit = subject.trim().length > 0 && description.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    window.location.href = mailtoLink(subject, description);
  };

  return (
    <AppLayout title={t('nav.support')}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start max-w-5xl">
        {/* Left — contact form */}
        <div className="bg-surface-card rounded-3xl p-lg custom-shadow space-y-4 order-last lg:order-none">
          <div>
            <p className="font-headline-sm text-headline-sm">{t('support.formTitle')}</p>
            <p className="text-body-sm text-on-surface-variant mt-0.5">{t('support.formSubtitle')}</p>
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-1.5">{t('support.subject')}</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t('support.subjectPlaceholder')}
              className="w-full bg-surface border border-border-subtle rounded-2xl px-4 py-3 font-body-md text-body-md focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-1.5">{t('support.description')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('support.descriptionPlaceholder')}
              rows={5}
              className="w-full bg-surface border border-border-subtle rounded-2xl px-4 py-3 font-body-md text-body-md focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="w-full py-3.5 bg-primary text-on-primary rounded-full font-body-lg text-body-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>mail</span>
            {t('support.submit')}
          </button>
          <p className="text-xs text-on-surface-variant text-center">{t('support.opensEmail', { email: SUPPORT_EMAIL })}</p>
        </div>

        {/* Right — quick actions + info */}
        <div className="space-y-lg">
          <div>
            <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('support.quickActions')}</p>
            <div className="bg-surface-card rounded-3xl custom-shadow overflow-hidden divide-y divide-border-subtle">
              <a
                href={whatsappLink(t('support.whatsappMessage'))}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3.5 p-md hover:bg-surface-container-low transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-success-green text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 22 }}>chat</span>
                </div>
                <div className="flex-1">
                  <p className="text-body-sm font-semibold">{t('support.whatsapp')}</p>
                  <p className="text-xs text-on-surface-variant">{t('support.repliesFast')}</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
              </a>
              <a href={mailtoLink(t('support.emailSubject'), '')} className="flex items-center gap-3.5 p-md hover:bg-surface-container-low transition-colors">
                <div className="w-11 h-11 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 22 }}>mail</span>
                </div>
                <div className="flex-1">
                  <p className="text-body-sm font-semibold">{t('support.email')}</p>
                  <p className="text-xs text-on-surface-variant">{SUPPORT_EMAIL}</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
              </a>
            </div>
          </div>

          <div className="bg-gradient-to-br from-zinc-900 to-zinc-700 text-white rounded-3xl p-lg custom-shadow-lg">
            <div className="w-11 h-11 rounded-full bg-on-primary/10 flex items-center justify-center mb-3">
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>help</span>
            </div>
            <p className="font-body-lg text-body-lg font-bold mb-1">{t('support.quickAnswer')}</p>
            <p className="text-xs opacity-60 mb-4">{t('support.quickAnswerBody')}</p>
            <button onClick={() => navigate('/faqs')} className="inline-flex items-center gap-1.5 text-sm font-semibold bg-on-primary/10 hover:bg-on-primary/20 rounded-full px-4 py-2 transition-colors">
              {t('support.browseFaqs')}
              <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 16 }}>arrow_forward</span>
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}