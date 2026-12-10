import { ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../components/layout/AppLayout';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { toast } from '../components/ui/toast';
import { formatPhone } from '../domain/validation';
import { useAuth } from '../contexts/AuthContext';
import { useOwnerProfile } from '../hooks/useOwnerProfile';
import { getMyPlan } from '../lib/access';
import AppearanceSettings from './settings/AppearanceSettings';
import PaymentAccountsSettings from './settings/PaymentAccountsSettings';
import ReminderTemplatesSettings from './settings/ReminderTemplatesSettings';
import DataSettings from './settings/DataSettings';
import BrandingSettings from './settings/BrandingSettings';
import HostelsSettings from './settings/HostelsSettings';
import EditProfileModal from './settings/EditProfileModal';

// Settings as a menu, not one long page. Each item opens its own screen
// (/profile/brand ...). On a computer the screen opens next to the menu.
const SECTIONS = {
  brand: { icon: 'palette', tone: 'bg-violet-500', title: 'brand.title', desc: 'settingsHub.brandDesc', el: <BrandingSettings /> },
  hostels: { icon: 'apartment', tone: 'bg-sky-500', title: 'hostels.title', desc: 'settingsHub.hostelsDesc', el: <HostelsSettings /> },
  payments: { icon: 'account_balance_wallet', tone: 'bg-emerald-500', title: 'accounts.title', desc: 'settingsHub.paymentsDesc', el: <PaymentAccountsSettings /> },
  reminders: { icon: 'chat', tone: 'bg-green-600', title: 'templates.title', desc: 'settingsHub.remindersDesc', el: <ReminderTemplatesSettings /> },
  appearance: { icon: 'contrast', tone: 'bg-slate-700', title: 'settingsHub.appearance', desc: 'settingsHub.appearanceDesc', el: <AppearanceSettings /> },
  data: { icon: 'upload_file', tone: 'bg-amber-500', title: 'dataTools.title', desc: 'settingsHub.dataDesc', el: <DataSettings /> },
} as const;
type Key = keyof typeof SECTIONS;
const GROUPS: { title: string; keys: Key[] }[] = [
  { title: 'settingsHub.yourHostel', keys: ['brand', 'hostels', 'payments', 'reminders'] },
  { title: 'settingsHub.app', keys: ['appearance', 'data'] },
];

function Row({ icon, tone, title, desc, to, onClick, active, danger, trailing }: {
  icon: string; tone: string; title: string; desc?: string; to?: string; onClick?: () => void; active?: boolean; danger?: boolean; trailing?: ReactNode;
}) {
  const inner = (
    <>
      <span className={`w-10 h-10 rounded-xl ${tone} text-white flex items-center justify-center shrink-0`}>
        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{icon}</span>
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block text-body-sm font-semibold ${danger ? 'text-error' : ''}`}>{title}</span>
        {desc && <span className="block text-xs text-on-surface-variant truncate">{desc}</span>}
      </span>
      {trailing ?? <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 20 }}>chevron_right</span>}
    </>
  );
  const cls = `w-full flex items-center gap-3 px-3.5 py-3 text-start transition-colors ${active ? 'bg-surface-container' : 'hover:bg-surface-container-low'}`;
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button onClick={onClick} className={cls}>{inner}</button>;
}

export default function ProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { section } = useParams();
  const { session, signOut, resetPassword, isAdmin } = useAuth();
  const { ownerName, hostelName, phone } = useOwnerProfile();
  const plan = useQuery({ queryKey: ['my-plan'], queryFn: getMyPlan, staleTime: 30 * 60_000 });
  const [editing, setEditing] = useState(false);
  const email = session?.user?.email ?? '';
  const current = section && section in SECTIONS ? (section as Key) : null;

  const changePassword = async () => {
    if (!email || !(await confirm({ title: t('profile.changePassword'), message: t('profile.resetConfirm', { email }), confirmLabel: t('common.send') }))) return;
    const { error } = await resetPassword(email);
    if (error) toast.error(error);
    else toast.success(t('profile.resetSent'));
  };
  const logOut = async () => {
    if (await confirm({ title: t('profile.logOut'), message: t('profile.logOutConfirm'), confirmLabel: t('profile.yesLogOut'), danger: true })) signOut();
  };

  const p = plan.data;
  const planLabel = !p ? null : p.state === 'none' ? (p.planName ?? t('settingsHub.lifetime')) : p.planName;

  const menu = (
    <div className="space-y-lg">
      {/* Who you are */}
      <div className="rounded-3xl bg-inverse-surface text-inverse-on-surface p-md flex items-center gap-3.5">
        <span className="w-14 h-14 rounded-2xl bg-inverse-on-surface text-inverse-surface flex items-center justify-center font-bold text-xl shrink-0">
          {ownerName?.[0]?.toUpperCase() ?? 'H'}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-body-lg truncate">{ownerName || t('common.notSet')}</span>
          <span className="block text-xs opacity-75 truncate">{hostelName || t('common.notSet')}</span>
          <span className="block text-xs opacity-75 truncate" dir="ltr">{[formatPhone(phone), email].filter(Boolean).join(' · ')}</span>
        </span>
        <button onClick={() => setEditing(true)} aria-label={t('profile.edit')} className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
        </button>
      </div>

      {planLabel && (
        <Link to="/renew" className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-400/15 to-orange-500/15 px-4 py-3">
          <span className="material-symbols-outlined text-orange-500" style={{ fontVariationSettings: "'FILL' 1" }}>workspace_premium</span>
          <span className="flex-1 text-body-sm">
            <span className="font-bold">{planLabel}</span>
            <span className="text-on-surface-variant"> · {p!.state === 'none' ? t('settingsHub.forever') : t(`admin.orgStatus.${p!.state}`)}</span>
          </span>
        </Link>
      )}

      {GROUPS.map((g) => (
        <section key={g.title}>
          <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2 ms-1">{t(g.title)}</p>
          <div className="bg-surface-card rounded-2xl custom-shadow overflow-hidden divide-y divide-border-subtle">
            {g.keys.map((k) => (
              <Row key={k} icon={SECTIONS[k].icon} tone={SECTIONS[k].tone} title={t(SECTIONS[k].title)} desc={t(SECTIONS[k].desc)} to={`/profile/${k}`} active={current === k} />
            ))}
          </div>
        </section>
      ))}

      <section>
        <p className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-2 ms-1">{t('profile.account')}</p>
        <div className="bg-surface-card rounded-2xl custom-shadow overflow-hidden divide-y divide-border-subtle">
          {isAdmin && <Row icon="admin_panel_settings" tone="bg-orange-500" title={t('nav.admin')} to="/admin" />}
          <Row icon="help" tone="bg-teal-500" title={t('profile.getHelp')} onClick={() => navigate('/faqs')} />
          <Row icon="key" tone="bg-zinc-500" title={t('profile.changePassword')} onClick={changePassword} />
          <Row icon="logout" tone="bg-red-500" title={t('profile.logOut')} onClick={logOut} danger trailing={<span />} />
        </div>
      </section>
    </div>
  );

  return (
    <AppLayout title={current ? t(SECTIONS[current].title) : t('profile.title')}>
      <div className="grid lg:grid-cols-[360px_1fr] gap-lg items-start max-w-5xl">
        <div className={current ? 'hidden lg:block' : ''}>{menu}</div>
        <div className={current ? 'animate-[fadeUp_.25s_ease-out]' : 'hidden lg:block'}>
          {current ? (
            <>
              <Link to="/profile" className="lg:hidden inline-flex items-center gap-1 text-body-sm font-semibold text-on-surface-variant mb-3">
                <span className="material-symbols-outlined rtl:rotate-180" style={{ fontSize: 18 }}>arrow_back</span>
                {t('profile.title')}
              </Link>
              {SECTIONS[current].el}
            </>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-outline-variant p-lg text-center text-body-sm text-on-surface-variant">
              <span className="material-symbols-outlined block mx-auto mb-2" style={{ fontSize: 32 }}>tune</span>
              {t('settingsHub.pick')}
            </div>
          )}
        </div>
      </div>
      <EditProfileModal open={editing} onClose={() => setEditing(false)} />
    </AppLayout>
  );
}
