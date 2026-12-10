import { NavLink } from 'react-router-dom';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Dashboard', end: true },
  { to: '/rooms', icon: 'bed', label: 'Rooms' },
  { to: '/students', icon: 'group', label: 'Students' },
  { to: '/finance', icon: 'payments', label: 'Finance' },
  { to: '/staff', icon: 'badge', label: 'Staff' },
  { to: '/guests', icon: 'person_add', label: 'Guests' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors group ${
    isActive
      ? 'text-white font-bold border-r-4 border-white bg-white/10'
      : 'text-white/60 hover:bg-white/10'
  }`;

export default function Sidebar() {
  const { ownerName } = useOwnerProfile();

  return (
    <aside className="hidden md:flex flex-col h-screen w-64 fixed left-0 top-0 py-lg px-md bg-black border-r border-white/10 z-50">
      <div className="flex items-center gap-3 mb-lg px-2">
        <img src="/assets/icon.png" className="w-10 h-10 rounded-lg object-contain shrink-0" alt="Hostelry" />
        <div className="overflow-hidden">
          <h1 className="font-headline-md text-headline-sm font-bold text-white leading-tight truncate">
            Hostelry
          </h1>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
            <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            <span className="font-body-md text-body-md">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto pt-md border-t border-white/10 space-y-1">
        <NavLink to="/more" className={linkClass}>
          <span className="material-symbols-outlined text-[20px]">more_horiz</span>
          <span className="font-body-md text-body-md">More</span>
        </NavLink>
        <NavLink to="/profile" className="flex items-center gap-3 px-4 pt-md mt-2 border-t border-white/10 rounded-lg -mx-1 transition-colors">
          <div className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center font-semibold text-body-sm shrink-0">
            {ownerName?.[0]?.toUpperCase() ?? 'H'}
          </div>
          <div className="overflow-hidden">
            <p className="font-body-md text-body-md font-medium text-white truncate">{ownerName || 'Admin'}</p>
            <p className="font-label-md text-[11px] text-white/50 truncate">Owner</p>
          </div>
        </NavLink>
      </div>
    </aside>
  );
}