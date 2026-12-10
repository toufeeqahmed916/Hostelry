import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../../components/LanguageToggle';
import HostelryLogo from '../../components/brand/HostelryLogo';
import { useAuth } from '../../contexts/AuthContext';
import RequestsTab from './RequestsTab';
import ClientsTab from './ClientsTab';
import AdminSettingsTab from './AdminSettingsTab';

const TABS = ['requests', 'clients', 'settings'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, string> = { requests: 'inbox', clients: 'apartment', settings: 'settings' };

// /admin: Hostelry's own panel (platform admins only, checked by the
// database on every call too). Approve new clients, renewals, plans.
export default function AdminPage() {
  const { t } = useTranslation();
  const { account, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>(() => (TABS.includes(location.hash.slice(1) as Tab) ? (location.hash.slice(1) as Tab) : 'requests'));
  useEffect(() => {
    history.replaceState(null, '', `#${tab}`);
    document.title = `${t(`admin.tabs.${tab}`)} | Hostelry admin`;
  }, [tab, t]);

  return (
    <div className="min-h-screen bg-background text-on-background">
      <header className="sticky top-0 z-30 bg-chrome text-on-chrome">
        <div className="max-w-5xl mx-auto px-md h-14 flex items-center gap-3">
          <HostelryLogo className="w-7 h-7" />
          <span className="font-bold">{t('admin.title')}</span>
          <span className="flex-1" />
          <LanguageToggle className="bg-on-chrome/10 text-on-chrome" />
          {account?.status === 'active' && (
            <Link to="/" className="text-body-sm font-semibold px-3 py-1.5 rounded-full bg-on-chrome/10">{t('admin.openApp')}</Link>
          )}
          <button onClick={signOut} aria-label={t('profile.logOut')} className="p-2 rounded-full hover:bg-on-chrome/10">
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
        <nav className="max-w-5xl mx-auto px-md flex gap-1">
          {TABS.map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              aria-current={tab === k ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-2.5 text-body-sm font-semibold border-b-2 ${tab === k ? 'border-on-chrome' : 'border-transparent opacity-70'}`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{ICONS[k]}</span>
              {t(`admin.tabs.${k}`)}
            </button>
          ))}
        </nav>
      </header>
      <main className="max-w-5xl mx-auto p-md md:p-lg">
        {tab === 'requests' && <RequestsTab />}
        {tab === 'clients' && <ClientsTab />}
        {tab === 'settings' && <AdminSettingsTab />}
      </main>
    </div>
  );
}
