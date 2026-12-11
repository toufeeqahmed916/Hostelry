import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../../components/LanguageToggle';
import HostelryLogo from '../../components/brand/HostelryLogo';
import { useAuth } from '../../contexts/AuthContext';
import RequestsTab from './RequestsTab';
import ClientsTab from './ClientsTab';
import AdminSettingsTab from './AdminSettingsTab';
import AdminSummary from './AdminSummary';
import AddClientModal from './AddClientModal';
import { Segmented } from '../../components/ui/kit';

const TABS = ['requests', 'clients', 'settings'] as const;
type Tab = (typeof TABS)[number];
const ICONS: Record<Tab, string> = { requests: 'inbox', clients: 'apartment', settings: 'settings' };

// /admin: Hostelry's own panel (platform admins only, checked by the
// database on every call too). Approve new clients, renewals, plans.
export default function AdminPage() {
  const { t } = useTranslation();
  const { account, signOut } = useAuth();
  const [adding, setAdding] = useState(false);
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
          <span className="font-bold truncate min-w-0">{t('admin.title')}</span>
          <span className="flex-1" />
          <LanguageToggle className="bg-on-chrome/10 text-on-chrome" />
          {account?.status === 'active' && (
            <Link to="/" className="text-body-sm font-semibold whitespace-nowrap px-3 py-1.5 rounded-full bg-on-chrome/10">{t('admin.openApp')}</Link>
          )}
          <button onClick={signOut} aria-label={t('profile.logOut')} className="p-2 rounded-full hover:bg-on-chrome/10">
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
      </header>
      <main className="max-w-5xl mx-auto p-md md:p-lg space-y-md">
        <AdminSummary onOpen={setTab} />
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="sm:max-w-md flex-1">
            <Segmented value={tab} onChange={setTab} options={TABS.map((k) => ({ key: k, label: t(`admin.tabs.${k}`), icon: ICONS[k] }))} />
          </div>
          <button onClick={() => setAdding(true)} className="h-11 px-5 rounded-full bg-primary text-on-primary font-bold text-body-sm flex items-center justify-center gap-2 shrink-0">
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>person_add</span>
            {t('admin.addClient.button')}
          </button>
        </div>
        <AddClientModal open={adding} onClose={() => setAdding(false)} />
        {tab === 'requests' && <RequestsTab />}
        {tab === 'clients' && <ClientsTab />}
        {tab === 'settings' && <AdminSettingsTab />}
      </main>
    </div>
  );
}
