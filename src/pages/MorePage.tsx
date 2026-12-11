import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { changeLanguage } from '../components/LanguageToggle';
import { currentLanguage } from '../i18n';
import { useAuth } from '../contexts/AuthContext';

interface Item { to: string; icon: string; label: string; desc: string; tone: string }

// Everything that isn't a bottom tab on phones: big coloured tiles for the
// day-to-day pages, then a short list for settings and help.
const MANAGE: Item[] = [
  { to: '/staff', icon: 'badge', label: 'nav.staff', desc: 'more.staffDesc', tone: 'from-violet-500 to-purple-600' },
  { to: '/guests', icon: 'hotel', label: 'nav.guests', desc: 'more.guestsDesc', tone: 'from-sky-500 to-blue-600' },
  { to: '/reports', icon: 'bar_chart', label: 'nav.reports', desc: 'more.reportsDesc', tone: 'from-emerald-500 to-teal-600' },
  { to: '/history', icon: 'history', label: 'nav.history', desc: 'more.historyDesc', tone: 'from-amber-400 to-orange-500' },
  { to: '/reports/hisaab', icon: 'picture_as_pdf', label: 'hisaab.title', desc: 'hisaab.cardSub', tone: 'from-rose-500 to-red-600' },
  { to: '/register', icon: 'id_card', label: 'register.title', desc: 'register.cardSub', tone: 'from-cyan-500 to-sky-700' },
];
const ACCOUNT: Omit<Item, 'tone'>[] = [
  { to: '/profile', icon: 'settings', label: 'nav.settings', desc: 'more.settingsDesc' },
  { to: '/support', icon: 'support_agent', label: 'nav.support', desc: 'more.supportDesc' },
  { to: '/faqs', icon: 'help', label: 'nav.faqs', desc: 'more.faqsDesc' },
];
const ROW_TONES = ['bg-slate-700', 'bg-teal-500', 'bg-sky-500', 'bg-orange-500'];

export default function MorePage() {
  const { t } = useTranslation();
  const { ownerName, hostelName } = useOwnerProfile();
  const urdu = currentLanguage() === 'ur';
  const { isAdmin } = useAuth();
  const accountItems = isAdmin ? [...ACCOUNT, { to: '/admin', icon: 'admin_panel_settings', label: 'nav.admin', desc: 'more.adminDesc' }] : ACCOUNT;

  return (
    <AppLayout title={t('nav.more')}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start max-w-5xl">
        <div className="space-y-lg">
          <Link to="/profile" className="rounded-3xl bg-inverse-surface text-inverse-on-surface p-md flex items-center gap-3.5 custom-shadow-lg">
            <span className="w-14 h-14 rounded-2xl bg-inverse-on-surface text-inverse-surface flex items-center justify-center font-bold text-xl shrink-0">
              {ownerName?.[0]?.toUpperCase() ?? 'H'}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-bold text-body-lg truncate">{ownerName || t('common.admin')}</span>
              <span className="block text-xs opacity-75 truncate">{hostelName || 'Hostelry'}</span>
            </span>
            <span className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>chevron_right</span>
            </span>
          </Link>

          <section>
            <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2 ms-1">{t('more.manage')}</p>
            <div className="grid grid-cols-2 gap-card-gap">
              {MANAGE.map((item) => (
                <Link key={item.to} to={item.to} className="bg-surface-card rounded-3xl p-md custom-shadow flex flex-col gap-3 active:scale-[0.98] transition-transform">
                  <span className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.tone} text-white flex items-center justify-center shadow-md`}>
                    <span className="material-symbols-outlined" style={{ fontSize: 24 }}>{item.icon}</span>
                  </span>
                  <span>
                    <span className="block text-body-md font-bold">{t(item.label)}</span>
                    <span className="block text-[11px] text-on-surface-variant leading-snug line-clamp-2">{t(item.desc)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-lg">
          <section>
            <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2 ms-1">{t('more.accountHelp')}</p>
            <div className="bg-surface-card rounded-3xl custom-shadow overflow-hidden divide-y divide-border-subtle">
              {/* Quick language switch, right where owners look for it */}
              <button onClick={() => changeLanguage(urdu ? 'en' : 'ur')} className="w-full flex items-center gap-3 px-3.5 py-3 text-start hover:bg-surface-container-low">
                <span className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>translate</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body-sm font-semibold">{t('language.title')}</span>
                  <span className="block text-xs text-on-surface-variant">{urdu ? 'اردو' : 'English'}</span>
                </span>
                <span className="px-3 py-1.5 rounded-full bg-surface-container text-xs font-semibold">{urdu ? 'English' : 'اردو'}</span>
              </button>
              {accountItems.map((item, i) => (
                <Link key={item.to} to={item.to} className="flex items-center gap-3 px-3.5 py-3 hover:bg-surface-container-low">
                  <span className={`w-10 h-10 rounded-xl ${ROW_TONES[i % ROW_TONES.length]} text-white flex items-center justify-center shrink-0`}>
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{item.icon}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body-sm font-semibold">{t(item.label)}</span>
                    <span className="block text-xs text-on-surface-variant truncate">{t(item.desc)}</span>
                  </span>
                  <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 20 }}>chevron_right</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
