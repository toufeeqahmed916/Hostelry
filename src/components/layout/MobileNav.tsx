import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Home', end: true },
  { to: '/rooms', icon: 'bed', label: 'Rooms' },
  { to: '/students', icon: 'group', label: 'Students' },
  { to: '/finance', icon: 'payments', label: 'Finance' },
  { to: '/staff', icon: 'badge', label: 'Staff' },
  { to: '/guests', icon: 'person_add', label: 'Guests' },
  { to: '/more', icon: 'more_horiz', label: 'More' },
];

export default function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-on-surface rounded-full shadow-xl flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar max-w-[94vw]">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex items-center gap-1.5 px-3 py-2 rounded-full shrink-0 transition-all active:scale-95 ${
              isActive ? 'bg-surface text-on-surface' : 'text-surface/60'
            }`
          }
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
            {item.icon}
          </span>
          <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}