import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { SearchBox } from '../components/layout/Topbar';

const SUPPORT_NUMBER = '923243633449';

// Question ids; the text lives in the translation files under faq.items.
const FAQ_IDS = [
  'addTenant', 'editTenant', 'markPaid', 'dueDate', 'changeRent', 'checkout', 'salary',
  'reminder', 'editRoom', 'deleteRoom', 'internet', 'backup', 'forgotPassword', 'devices',
] as const;

export default function FAQsPage() {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const shown = FAQ_IDS.map((id, i) => ({ id, i })).filter(({ id }) => !q || `${t(`faq.items.${id}.q`)} ${t(`faq.items.${id}.a`)}`.toLowerCase().includes(q));
  const supportLink = `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(t('support.whatsappMessage'))}`;

  return (
    <AppLayout title={t('nav.faqs')}>
      <a
        href={supportLink}
        target="_blank"
        rel="noreferrer"
        className="bg-gradient-to-br from-emerald-600 to-green-800 text-white rounded-3xl p-md custom-shadow-lg flex items-center gap-3.5 max-w-3xl"
      >
        <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined" style={{ fontSize: 24 }}>chat</span>
        </div>
        <div className="flex-1">
          <p className="font-body-lg text-body-lg font-bold">{t('faq.chatTitle')}</p>
          <p className="text-xs opacity-80">{t('faq.chatSubtitle')}</p>
        </div>
        <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>arrow_forward</span>
      </a>

      <div>
        <p className="font-headline-sm text-headline-sm mb-3">{t('faq.title')}</p>
        <div className="max-w-3xl mb-3"><SearchBox value={search} onChange={setSearch} placeholder={t('faq.search')} /></div>
        {shown.length === 0 && <p className="text-body-sm text-on-surface-variant py-md">{t('faq.noMatch')}</p>}
        {/* Two-column masonry on wide screens — each card avoids splitting across columns */}
        <div className="columns-1 lg:columns-2 gap-4 [column-fill:_balance]">
          {shown.map(({ id, i }) => (
            <div key={id} className={`bg-surface-card rounded-2xl custom-shadow overflow-hidden mb-3 break-inside-avoid transition-colors ${openIndex === i ? 'ring-2 ring-on-surface/10' : ''}`}>
              <button
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                aria-expanded={openIndex === i}
                className="w-full flex items-center justify-between p-md text-start"
              >
                <span className="text-body-sm font-bold pe-3">{t(`faq.items.${id}.q`)}</span>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-transform ${openIndex === i ? 'bg-on-surface text-surface rotate-45' : 'bg-surface-container'}`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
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
