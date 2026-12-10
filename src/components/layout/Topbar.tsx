import { useNavigate } from 'react-router-dom';
import { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllGuests } from '../../lib/guests';
import { getAllPayments } from '../../lib/payments';
import { getAllStaff, getSalaryPayments } from '../../lib/staff';
import { getAllStudents } from '../../lib/tenants';
import { getDaysRemaining } from '../../utils/dates';
import { getCurrentPeriod } from '../../domain/period';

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
  const hostelId = hostel!.id;
  const { month, year } = getCurrentPeriod();

  // Shares the query cache with Notifications/Dashboard, so this is
  // effectively free once any other page has loaded the same data.
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const staffQ = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId) });
  const salaryQ = useQuery({ queryKey: ['salary-payments', hostelId], queryFn: () => getSalaryPayments(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const unpaidStudents = (studentsQ.data ?? [])
    .filter((s) => s.active)
    .filter((s) => !(paymentsQ.data ?? []).some((p) => p.studentId === s.id && p.month === month && p.year === year && p.paid)).length;
  const unpaidStaff = (staffQ.data ?? [])
    .filter((s) => !(salaryQ.data ?? []).some((sp) => sp.staffId === s.id && sp.month === month && sp.year === year && sp.paid)).length;
  const guestAlerts = (guestsQ.data ?? []).filter((g) => g.active && getDaysRemaining(g.checkOutDate) <= 1).length;
  const badgeCount = unpaidStudents + unpaidStaff + guestAlerts;

  return (
    <header className="fixed top-0 right-0 left-0 md:left-64 h-16 bg-black z-40 flex justify-between items-center px-md border-b border-white/10">
      <h2 className="font-headline-md text-headline-md text-white">{title}</h2>
      {onSearchChange && (
        <div className="hidden md:block flex-1 max-w-md ml-lg">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-white/40 text-[20px]">
  search
</span>
<input
  value={search ?? ''}
  onChange={(e) => onSearchChange(e.target.value)}
  className="w-full h-10 pl-10 pr-4 bg-white/10 text-white rounded-full border border-transparent focus:border-white/40 focus:outline-none font-body-sm text-body-sm placeholder:text-white/40"
  placeholder={searchPlaceholder ?? 'Search…'}
/>
          </div>
        </div>
      )}
      <div className="flex items-center gap-sm ml-auto">
        <button
          onClick={() => navigate('/notifications')}
          title="Notifications"
          className="relative p-2 text-white/70 hover:bg-white/10 rounded-full transition-colors active:opacity-70"
        >
          <span className="material-symbols-outlined">notifications</span>
          {badgeCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 bg-error text-on-error rounded-full text-[9px] font-bold flex items-center justify-center">
              {badgeCount > 9 ? '9+' : badgeCount}
            </span>
          )}
        </button>
        <div className="hidden md:block w-px h-6 bg-white/10 mx-1" />
<div className="hidden md:flex items-center gap-2">
  <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center font-semibold text-body-sm">
    {ownerName?.[0]?.toUpperCase() ?? 'H'}
  </div>
</div>
        {actions && <div className="flex items-center gap-2 ml-1">{actions}</div>}
      </div>
    </header>
  );
}