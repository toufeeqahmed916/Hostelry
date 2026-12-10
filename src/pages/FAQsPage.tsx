import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';

const SUPPORT_NUMBER = '923243633449';

// Question ids; the text lives in the translation files under faq.items.
const FAQ_IDS = [
  'addTenant', 'editTenant', 'markPaid', 'dueDate', 'changeRent', 'checkout', 'salary',
  'reminder', 'editRoom', 'deleteRoom', 'internet', 'backup', 'forgotPassword', 'devices',
] as const;

export default function FAQsPage() {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const supportLink = `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(t('support.whatsappMessage'))}`;

  return (
    <AppLayout title={t('nav.faqs')}>
      <a
        href={supportLink}
        target="_blank"
        rel="noreferrer"
        className="bg-primary text-on-primary rounded-2xl p-md custom-shadow flex items-center gap-3.5 max-w-3xl"
      >
        <div className="w-10 h-10 rounded-full bg-success-green/20 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-success-green" style={{ fontSize: 20 }}>chat</span>
        </div>
        <div className="flex-1">
          <p className="font-body-lg text-body-lg font-bold">{t('faq.chatTitle')}</p>
          <p className="text-xs opacity-60">{t('faq.chatSubtitle')}</p>
        </div>
        <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>arrow_forward</span>
      </a>

      <div>
        <p className="font-headline-sm text-headline-sm mb-3">{t('faq.title')}</p>
        {/* Two-column masonry on wide screens — each card avoids splitting across columns */}
        <div className="columns-1 lg:columns-2 gap-4 [column-fill:_balance]">
          {FAQ_IDS.map((id, i) => (
            <div key={id} className="bg-surface-card rounded-xl custom-shadow overflow-hidden mb-4 break-inside-avoid">
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                aria-expanded={openIndex === i}
                className="w-full flex items-center justify-between p-md text-start"
              >
                <span className="text-body-sm font-bold pe-3">{t(`faq.items.${id}.q`)}</span>
                <span className="material-symbols-outlined text-outline-variant shrink-0" style={{ fontSize: 18 }}>
                  {openIndex === i ? 'expand_less' : 'expand_more'}
                </span>
              </button>
              {openIndex === i && <p className="px-md pb-md text-body-sm text-on-surface-variant">{t(`faq.items.${id}.a`)}</p>}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
