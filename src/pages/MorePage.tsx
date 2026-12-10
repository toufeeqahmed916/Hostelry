import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { changeLanguage } from '../components/LanguageToggle';
import { currentLanguage } from '../i18n';
import { useAuth } from '../contexts/AuthContext';

interface Item { to: string; icon: string; label: string; desc: string }

// Everything that isn't a bottom tab on phones, in two groups.
// Wide screens show the groups side by side so the page isn't half empty.
const MANAGE: Item[] = [
  { to: '/staff', icon: 'badge', label: 'nav.staff', desc: 'more.staffDesc' },
  { to: '/guests', icon: 'person_add', label: 'nav.guests', desc: 'more.guestsDesc' },
  { to: '/reports', icon: 'bar_chart', label: 'nav.reports', desc: 'more.reportsDesc' },
  { to: '/history', icon: 'history', label: 'nav.history', desc: 'more.historyDesc' },
];
const ACCOUNT: Item[] = [
  { to: '/profile', icon: 'settings', label: 'nav.settings', desc: 'more.settingsDesc' },
  { to: '/support', icon: 'support_agent', label: 'nav.support', desc: 'more.supportDesc' },
  { to: '/faqs', icon: 'help', label: 'nav.faqs', desc: 'more.faqsDesc' },
];

function Group({ title, items }: { title: string; items: Item[] }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <section>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{title}</p>
      <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden divide-y divide-border-subtle">
        {items.map((item) => (
          <button
            key={item.to}
            onClick={() => navigate(item.to)}
            className="w-full flex items-center gap-3.5 p-md text-start hover:bg-surface-container-low transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{item.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-body-sm font-semibold">{t(item.label)}</p>
              <p className="text-xs text-on-surface-variant">{t(item.desc)}</p>
            </div>
            <span className="material-symbols-outlined text-outline-variant shrink-0 rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function MorePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { ownerName, hostelName } = useOwnerProfile();
  const urdu = currentLanguage() === 'ur';
  const { isAdmin } = useAuth();
  const accountItems = isAdmin ? [...ACCOUNT, { to: '/admin', icon: 'admin_panel_settings', label: 'nav.admin', desc: 'more.adminDesc' }] : ACCOUNT;

  return (
    <AppLayout title={t('nav.more')}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start max-w-5xl">
        <div className="space-y-lg">
          <button
            onClick={() => navigate('/profile')}
            className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-start"
          >
            <div className="w-12 h-12 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-lg shrink-0">
              {ownerName?.[0]?.toUpperCase() ?? 'H'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-body-lg text-body-lg truncate">{ownerName || t('common.admin')}</p>
              <p className="text-xs text-on-surface-variant truncate">{hostelName || 'Hostelry'}</p>
            </div>
            <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
          </button>
          <Group title={t('more.manage')} items={MANAGE} />
        </div>

        <div className="space-y-lg">
          {/* Quick language switch, right where owners look for it */}
          <button
            onClick={() => changeLanguage(urdu ? 'en' : 'ur')}
            className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-start"
          >
            <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">translate</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-body-lg text-body-lg">{t('language.title')}</p>
              <p className="text-xs text-on-surface-variant">{urdu ? 'اردو' : 'English'}</p>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-surface-container text-xs font-semibold">{urdu ? 'English' : 'اردو'}</span>
          </button>
          <Group title={t('more.accountHelp')} items={accountItems} />
        </div>
      </div>
    </AppLayout>
  );
}
