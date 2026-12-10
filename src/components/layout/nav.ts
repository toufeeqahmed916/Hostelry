// Main sections. Phones show the first four plus "More" as bottom tabs; the
// rest live under "More". Labels are translation keys.
export interface NavItem {
  to: string;
  icon: string;
  label: string;
  end?: boolean;
}

export const PRIMARY_NAV: NavItem[] = [
  { to: '/', icon: 'grid_view', label: 'nav.today', end: true },
  { to: '/students', icon: 'group', label: 'nav.tenants' },
  { to: '/rooms', icon: 'bed', label: 'nav.rooms' },
  { to: '/finance', icon: 'account_balance_wallet', label: 'nav.money' },
];

export const SECONDARY_NAV: NavItem[] = [
  { to: '/staff', icon: 'badge', label: 'nav.staff' },
  { to: '/guests', icon: 'person_add', label: 'nav.guests' },
  { to: '/reports', icon: 'bar_chart', label: 'nav.reports' },
  { to: '/history', icon: 'history', label: 'nav.history' },
];

export const MORE_NAV: NavItem = { to: '/more', icon: 'more_horiz', label: 'nav.more' };

// The "More" tab stays highlighted on any page reached from it.
export const isUnderMore = (pathname: string) =>
  ['/more', '/staff', '/guests', '/reports', '/history', '/profile', '/support', '/faqs', '/notifications'].some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
