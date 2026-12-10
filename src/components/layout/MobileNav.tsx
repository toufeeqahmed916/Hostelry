import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useIdle } from '../../hooks/useIdle';
import { MORE_NAV, PRIMARY_NAV, isUnderMore } from './nav';

// Floating pill tab bar on phones: Today, Tenants, Rooms, Money, More.
// The open tab shows its icon and name in a light pill; the others show icons only.
// After 3 seconds with no tap or scroll it shrinks to 62% so it covers less of
// the screen, and grows back on the next touch.
const IDLE_MS = 3000;

export default function MobileNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const compact = useIdle(IDLE_MS, pathname);
  const tabs = [...PRIMARY_NAV, MORE_NAV];

  return (
    <div
      className="md:hidden fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pointer-events-none"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
    >
      <nav
        aria-label={t('nav.main')}
        className={`pointer-events-auto w-full max-w-md bg-chrome text-on-chrome rounded-full p-2 flex items-center
          shadow-[0_12px_28px_-8px_rgb(0_0_0/0.45)] ring-1 ring-on-chrome/10 origin-bottom
          transition-transform duration-300 ease-out motion-reduce:transition-none
          ${compact ? 'scale-[0.62]' : 'scale-100'}`}
      >
        {tabs.map((item) => {
          const label = t(item.label);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-label={label}
              className={({ isActive }) => {
                const on = isActive || (item.to === MORE_NAV.to && isUnderMore(pathname));
                return `h-12 rounded-full flex items-center justify-center gap-2 transition-all duration-300 active:scale-95 ${
                  on ? 'bg-on-chrome text-chrome px-5 shrink-0' : 'flex-1 min-w-0 text-on-chrome/60 hover:text-on-chrome'
                }`;
              }}
            >
              {({ isActive }) => {
                const on = isActive || (item.to === MORE_NAV.to && isUnderMore(pathname));
                return (
                  <>
                    <span
                      className="material-symbols-outlined"
                      style={{ fontSize: 24, fontVariationSettings: on ? '"FILL" 1, "wght" 600' : '"wght" 300' }}
                    >
                      {item.icon}
                    </span>
                    {on && <span className="text-[15px] font-bold whitespace-nowrap">{label}</span>}
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
