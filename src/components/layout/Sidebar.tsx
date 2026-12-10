import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import BrandMark from '../brand/BrandMark';
import { useBrand } from '../../contexts/BrandContext';
import HostelSwitcher from '../HostelSwitcher';
import { useAuth } from '../../contexts/AuthContext';
import { MORE_NAV, PRIMARY_NAV, SECONDARY_NAV } from './nav';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors group ${
    isActive ? 'text-on-chrome font-bold border-e-4 border-on-chrome bg-on-chrome/10' : 'text-on-chrome/60 hover:bg-on-chrome/10'
  }`;

export default function Sidebar() {
  const { t } = useTranslation();
  const { ownerName, hostelName } = useOwnerProfile();
  const { brand } = useBrand();
  const { isAdmin } = useAuth();

  return (
    <aside className="hidden md:flex flex-col h-screen w-64 fixed start-0 top-0 py-lg px-md bg-chrome border-e border-on-chrome/10 z-50">
      <div className="flex items-center gap-3 mb-lg px-2">
        <div className="w-10 h-10 rounded-lg bg-on-chrome text-chrome flex items-center justify-center shrink-0 overflow-hidden">
          <BrandMark className={brand.logoUrl ? 'w-10 h-10' : 'w-7 h-7'} rounded="rounded-lg" />
        </div>
        <h1 className="font-headline-md text-headline-sm font-bold text-on-chrome leading-tight truncate">{brand.slug || brand.logoUrl ? brand.name : hostelName || brand.name}</h1>
      </div>
      <div className="mb-md px-1"><HostelSwitcher /></div>
      <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
        {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
            <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            <span className="font-body-md text-body-md">{t(item.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto pt-md border-t border-on-chrome/10 space-y-1">
        {isAdmin && (
          <NavLink to="/admin" className={linkClass}>
            <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
            <span className="font-body-md text-body-md">{t('nav.admin')}</span>
          </NavLink>
        )}
        <NavLink to={MORE_NAV.to} className={linkClass}>
          <span className="material-symbols-outlined text-[20px]">{MORE_NAV.icon}</span>
          <span className="font-body-md text-body-md">{t(MORE_NAV.label)}</span>
        </NavLink>
        <NavLink to="/profile" className="flex items-center gap-3 px-4 pt-md mt-2 border-t border-on-chrome/10 rounded-lg -mx-1 transition-colors">
          <div className="w-9 h-9 rounded-full bg-on-chrome text-chrome flex items-center justify-center font-semibold text-body-sm shrink-0">
            {ownerName?.[0]?.toUpperCase() ?? 'H'}
          </div>
          <div className="overflow-hidden">
            <p className="font-body-md text-body-md font-medium text-on-chrome truncate">{ownerName || t('common.admin')}</p>
            <p className="font-label-md text-[11px] text-on-chrome/50 truncate">{t('roles.owner')}</p>
          </div>
        </NavLink>
      </div>
    </aside>
  );
}
