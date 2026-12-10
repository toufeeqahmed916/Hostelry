// How each kind of activity_log entry looks in History / Recent Activity.
// `sign`: '+' money in, '-' money out, null = just information (no +/-).

export interface ActivityLook {
  icon: string;
  iconColor: string;
  iconBg: string;
  subtitle: string;
  sign: '+' | '-' | null;
}

// Colours are CSS variables so they work in dark mode too.
const IN = { iconColor: 'rgb(var(--c-success-green))', iconBg: 'rgb(var(--c-tint-green))' };
const OUT = { iconColor: 'rgb(var(--c-accent-red))', iconBg: 'rgb(var(--c-tint-red))' };
const INFO = { iconColor: 'rgb(var(--c-on-surface))', iconBg: 'rgb(var(--c-surface-container))' };

const LOOKS: Record<string, ActivityLook> = {
  rent_paid: { icon: 'payments', ...IN, subtitle: 'Rent payment', sign: '+' },
  rent_payment_undone: { icon: 'undo', ...OUT, subtitle: 'Rent payment undone', sign: '-' },
  guest_checked_in: { icon: 'person_add', ...IN, subtitle: 'Guest stay', sign: '+' },
  guest_checked_out: { icon: 'logout', ...INFO, subtitle: 'Guest stay', sign: null },
  guest_deleted: { icon: 'delete', ...OUT, subtitle: 'Guest record removed', sign: null },
  expense_added: { icon: 'receipt_long', ...OUT, subtitle: 'Expense', sign: '-' },
  expense_deleted: { icon: 'delete', ...INFO, subtitle: 'Expense removed', sign: null },
  salary_paid: { icon: 'badge', ...OUT, subtitle: 'Staff salary', sign: '-' },
  salary_undone: { icon: 'undo', ...INFO, subtitle: 'Staff salary', sign: null },
  advance_given: { icon: 'account_balance_wallet', ...OUT, subtitle: 'Staff advance (peshgi)', sign: '-' },
  student_added: { icon: 'person_add', ...INFO, subtitle: 'New student', sign: null },
  student_left: { icon: 'logout', ...INFO, subtitle: 'Student left', sign: null },
  student_reactivated: { icon: 'login', ...INFO, subtitle: 'Student returned', sign: null },
  student_moved: { icon: 'swap_horiz', ...INFO, subtitle: 'Room change', sign: null },
  student_deleted: { icon: 'person_remove', ...INFO, subtitle: 'Student removed', sign: null },
  rent_changed: { icon: 'edit', ...INFO, subtitle: 'New monthly rent', sign: null },
  room_added: { icon: 'bed', ...INFO, subtitle: 'New room', sign: null },
  room_deleted: { icon: 'bed', ...INFO, subtitle: 'Room removed', sign: null },
  staff_added: { icon: 'badge', ...INFO, subtitle: 'New staff member', sign: null },
  staff_removed: { icon: 'person_remove', ...INFO, subtitle: 'Staff member removed', sign: null },
};

export const describeActivity = (action: string): ActivityLook =>
  LOOKS[action] ?? { icon: 'history', ...INFO, subtitle: 'Update', sign: null };
