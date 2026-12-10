// Selling and onboarding (Phase 7): pure rules, no network.

export type PlanState = 'none' | 'active' | 'expiring' | 'grace' | 'read_only' | 'suspended';

export interface Plan {
  id: string;
  name: string;
  price: number; // rupees per month
  maxBeds: number | null; // null = no limit
  maxHostels: number;
  customDomain: boolean;
  lifetime: boolean; // pay once, never ends
}

export interface MyPlan {
  organizationId: string;
  plan: string | null;
  planName: string | null;
  price: number | null;
  maxBeds: number | null;
  maxHostels: number | null;
  expiresAt: string | null;
  state: PlanState;
  daysLeft: number | null;
  bedsUsed: number;
  renewalPending: boolean;
}

export const MONTH_OPTIONS = [1, 3, 6, 12] as const;

// What to pay for a plan: whole rupees, price per month x months.
export const amountFor = (plan: Pick<Plan, 'price'> | null | undefined, months: number): number =>
  plan ? Math.max(0, Math.round(plan.price)) * Math.max(1, Math.round(months)) : 0;

// Banner on every page: when to show it and how loud.
export type BannerTone = 'info' | 'warning' | 'danger';
export const bannerFor = (p: MyPlan | null | undefined): { kind: PlanState; tone: BannerTone } | null => {
  if (!p) return null;
  if (p.state === 'expiring') return { kind: 'expiring', tone: 'info' };
  if (p.state === 'grace') return { kind: 'grace', tone: 'warning' };
  if (p.state === 'read_only') return { kind: 'read_only', tone: 'danger' };
  return null;
};

export const isReadOnly = (p: MyPlan | null | undefined) => p?.state === 'read_only' || p?.state === 'suspended';

// App link a client asks for on the form: same rule as the database.
export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
export const suggestSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/\b(boys?|girls?|hostel|hostels|pg|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/g, '');

// Hostel names typed one per line (or comma separated) -> clean list, max 20.
export const splitHostelNames = (text: string): string[] =>
  text
    .split(/[\n,]+/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length >= 2)
    .slice(0, 20);

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Temporary passwords are only ever made on the server; this checks what the
// owner chooses as their own new password.
export const passwordProblem = (pw: string): 'short' | 'weak' | null => {
  if (pw.length < 8) return 'short';
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'weak';
  return null;
};
