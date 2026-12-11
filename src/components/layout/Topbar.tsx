import { useNavigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllGuests } from '../../lib/guests';
import { getMyAlerts } from '../../lib/alerts';
import { getAllPayments } from '../../lib/payments';
import { getAllStaff, getSalaryPayments } from '../../lib/staff';
import { getAllStudents } from '../../lib/tenants';
import { getDaysRemaining } from '../../utils/dates';
import { getCurrentPeriod } from '../../domain/period';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../LanguageToggle';
import { showSearch } from '../GlobalSearch';

export default function Topbar({
  title,
  actions,
  search,
  onSearchChange,
  searchPlaceholder,
}: {
  title: string;
  actions?: ReactNode;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
}) {
  const { hostel } = useAuth();
  const { ownerName } = useOwnerProfile();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const { month, year } = getCurrentPeriod();

  // Shares the query cache with Notifications/Dashboard, so this is
  // effectively free once any other page has loaded the same data.
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const staffQ = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId) });
  const salaryQ = useQuery({ queryKey: ['salary-payments', hostelId], queryFn: () => getSalaryPayments(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const alertsQ = useQuery({ queryKey: ['my-alerts'], queryFn: getMyAlerts, staleTime: 5 * 60_000 });

  const unpaidStudents = (studentsQ.data ?? [])
    .filter((s) => s.active)
    .filter((s) => !(paymentsQ.data ?? []).some((p) => p.studentId === s.id && p.month === month && p.year === year && p.paid)).length;
  const unpaidStaff = (staffQ.data ?? [])
    .filter((s) => !(salaryQ.data ?? []).some((sp) => sp.staffId === s.id && sp.month === month && sp.year === year && sp.paid)).length;
  const guestAlerts = (guestsQ.data ?? []).filter((g) => g.active && getDaysRemaining(g.checkOutDate) <= 1).length;
  const unreadAlerts = (alertsQ.data ?? []).filter((a) => !a.readAt).length;
  const badgeCount = unpaidStudents + unpaidStaff + guestAlerts + unreadAlerts;

  return (
    <header className="fixed top-0 end-0 start-0 md:start-64 h-16 bg-chrome z-40 flex justify-between items-center gap-2 px-md border-b border-on-chrome/10">
      <h2 className="font-headline-md text-headline-sm md:text-headline-md text-on-chrome truncate">{title}</h2>
      {onSearchChange && (
        <div className="hidden md:block flex-1 max-w-md ms-lg">
          <SearchBox value={search ?? ''} onChange={onSearchChange} placeholder={searchPlaceholder ?? t('common.search')} dark />
        </div>
      )}
      <div className="flex items-center gap-1 md:gap-sm ms-auto shrink-0">
        <button
          onClick={showSearch}
          title={`${t('search.title')} (Ctrl+K)`}
          aria-label={t('search.title')}
          className="p-2 text-on-chrome/70 hover:bg-on-chrome/10 rounded-full transition-colors"
        >
          <span className="material-symbols-outlined">search</span>
        </button>
        <LanguageToggle className="text-on-chrome/80 hover:bg-on-chrome/10" />
        <button
          onClick={() => navigate('/notifications')}
          title={t('nav.notifications')}
          aria-label={t('nav.notifications')}
          className="relative p-2 text-on-chrome/70 hover:bg-on-chrome/10 rounded-full transition-colors active:opacity-70"
        >
          <span className="material-symbols-outlined">notifications</span>
          {badgeCount > 0 && (
            <span className="absolute top-1 end-1 w-4 h-4 bg-error text-on-error rounded-full text-[9px] font-bold flex items-center justify-center">
              {badgeCount > 9 ? '9+' : badgeCount}
            </span>
          )}
        </button>
        <div className="hidden md:block w-px h-6 bg-on-chrome/10 mx-1" />
        <button
          onClick={() => navigate('/profile')}
          title={t('profile.title')}
          aria-label={t('profile.title')}
          className="w-9 h-9 ms-0.5 rounded-full bg-on-chrome text-chrome flex items-center justify-center font-bold text-body-sm ring-2 ring-on-chrome/20 hover:ring-on-chrome/50 active:scale-95 transition-all shrink-0"
        >
          {ownerName?.[0]?.toUpperCase() ?? 'H'}
        </button>
        {actions && <div className="flex items-center gap-2 ms-1">{actions}</div>}
      </div>
    </header>
  );
}

// Search field used in the top bar (desktop) and above the list (phones).
export function SearchBox({ value, onChange, placeholder, dark = false }: { value: string; onChange: (v: string) => void; placeholder: string; dark?: boolean }) {
  return (
    <div className="relative">
      <span className={`material-symbols-outlined absolute start-3 top-1/2 -translate-y-1/2 text-[20px] ${dark ? 'text-on-chrome/40' : 'text-on-surface-variant'}`}>search</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full h-10 ps-10 pe-4 rounded-full border focus:outline-none font-body-sm text-body-sm ${
          dark
            ? 'bg-on-chrome/10 text-on-chrome border-transparent focus:border-on-chrome/40 placeholder:text-on-chrome/40'
            : 'bg-surface-card text-on-surface border-border-subtle focus:border-primary placeholder:text-on-surface-variant/60'
        }`}
      />
    </div>
  );
}
