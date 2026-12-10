import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { useOwnerProfile } from '../hooks/useOwnerProfile';

// Everything that isn't a bottom tab on phones.
const items = [
  { to: '/staff', icon: 'badge', label: 'nav.staff', desc: 'more.staffDesc' },
  { to: '/guests', icon: 'person_add', label: 'nav.guests', desc: 'more.guestsDesc' },
  { to: '/reports', icon: 'bar_chart', label: 'nav.reports', desc: 'more.reportsDesc' },
  { to: '/history', icon: 'history', label: 'nav.history', desc: 'more.historyDesc' },
  { to: '/profile', icon: 'settings', label: 'nav.settings', desc: 'more.settingsDesc' },
  { to: '/support', icon: 'support_agent', label: 'nav.support', desc: 'more.supportDesc' },
  { to: '/faqs', icon: 'help', label: 'nav.faqs', desc: 'more.faqsDesc' },
];

export default function MorePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { ownerName, hostelName } = useOwnerProfile();

  return (
    <AppLayout title={t('nav.more')}>
      <button
        onClick={() => navigate('/profile')}
        className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-start max-w-lg"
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

      <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden max-w-lg divide-y divide-border-subtle">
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
    </AppLayout>
  );
}
