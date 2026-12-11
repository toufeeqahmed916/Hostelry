// ============================================================
// Ported from Hostel 24 (React Native app) types/index.ts
// Adapted for the multi-tenant web version: every row belongs
// to a hostel (hostel_id), which is how Supabase Row Level
// Security keeps each owner's data private.
// ============================================================

export interface Hostel {
  id: string; // uuid, = auth user id of the owner
  name: string;
  ownerName: string;
  phone: string;
  status: 'pending' | 'active' | 'suspended'; // one-time purchase activation gate
  createdAt: string;
  organizationId?: string | null; // set once migration 0001 has run
  city?: string | null;
  address?: string | null;
  isPrimary?: boolean; // the owner's own account hostel (id = login id)
}

// Per-hostel key/value profile settings (owner name, hostel name,
// phone, onboarding flag) — shared with the mobile app's `app_settings`
// table, so editing your profile on one syncs to the other.
export interface Owner {
  name: string;
  hostelName: string;
  phone: string;
}

export interface Room {
  id: string;
  hostelId: string;
  name: string;
  beds: number;
  floor: number;
  type: 'Single' | 'Shared' | 'Double';
  branch: string;
  notes?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  hostelId: string;
  name: string;
  cnic?: string;
  phone?: string;
  roomId: string;
  roomName?: string;
  bed: string;
  rent: number;
  joinDate: string; // ISO date
  active: boolean;
  // Auto-captured the moment a student is deactivated — never shown
  // or edited directly. Lets Finance/Dashboard know which calendar
  // months a now-inactive student actually existed in, so past
  // revenue never changes retroactively when someone leaves.
  leftMonth?: number | null;
  leftYear?: number | null;
  payMethod: 'Cash' | 'Easypaisa' | 'Bank';
  // Language for this tenant's WhatsApp reminders; null = owner's app language.
  reminderLanguage?: 'en' | 'ur' | 'roman' | null;
  notes?: string;
  // Profile (migration 0010). Photos are paths in the private tenant-docs bucket.
  fatherName?: string | null;
  guardianPhone?: string | null;
  homeAddress?: string | null;
  institute?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  photoPath?: string | null;
  cnicFrontPath?: string | null;
  cnicBackPath?: string | null;
  createdAt: string;
}

export type StudentProfile = Pick<
  Student,
  'fatherName' | 'guardianPhone' | 'homeAddress' | 'institute' | 'emergencyName' | 'emergencyPhone' | 'photoPath' | 'cnicFrontPath' | 'cnicBackPath'
>;

// Security deposit ledger (migration 0010).
export interface DepositEntry {
  id: string;
  hostelId: string;
  studentId: string;
  kind: 'received' | 'deducted' | 'refunded';
  amount: number;
  reason?: string | null;
  entryDate: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  hostelId: string;
  studentId: string;
  studentName?: string;
  studentPhone?: string;
  month: number; // 1-12
  year: number;
  amount: number; // full amount due (rent + any carried-forward balance)
  paid: boolean; // true only once paidAmount fully covers amount
  paidAmount: number; // what's actually been collected so far (supports partial payments)
  carriedAmount: number; // portion of `amount` that's carried over from a prior unpaid month
  rolledForward: boolean; // true once this row's shortfall has been rolled into a later month
  promiseDate?: string | null; // date the student promised to pay the rest, if partial
  paidDate?: string | null;
  payMode?: PayMode | null; // how it was paid (migration 0009)
  tid?: string | null; // JazzCash / Easypaisa / bank transaction id
  proofPath?: string | null; // screenshot in the payment-proofs bucket
  extraCharges: number; // part of `amount` the owner added this month (migration 0015)
  extraNote?: string | null; // what the extra charges were for
  createdAt: string;
}

// Cash first: most rent in Pakistan is still paid in cash.
export const PAY_MODES = ['cash', 'jazzcash', 'easypaisa', 'bank', 'raast', 'other'] as const;
export type PayMode = (typeof PAY_MODES)[number];

export interface Expense {
  id: string;
  hostelId: string;
  category: string;
  amount: number;
  description?: string;
  date: string;
  paid: boolean;
  createdAt: string;
}

export interface Staff {
  id: string;
  hostelId: string;
  name: string;
  role: string;
  salary: number;
  phone?: string;
  active: boolean;
  createdAt: string;
}

export interface SalaryPayment {
  id: string;
  hostelId: string;
  staffId: string;
  staffName?: string;
  month: number;
  year: number;
  amount: number;
  paid: boolean;
  paidDate?: string | null;
  expenseId?: string | null;
  createdAt: string;
}

// Staff salary advance ("peshgi") — deducted automatically the next
// time that staff member's salary is marked paid.
export interface StaffAdvance {
  id: string;
  hostelId: string;
  staffId: string;
  staffName?: string;
  amount: number;
  dateGiven: string;
  notes?: string;
  settled: boolean;
  settledDate?: string | null;
  expenseId?: string | null;
  createdAt: string;
}

export interface Guest {
  id: string;
  hostelId: string;
  name: string;
  phone?: string;
  cnic?: string;
  roomId: string;
  roomName?: string;
  bed: string;
  dailyRate: number;
  days: number;
  totalAmount: number;
  checkInDate: string;
  checkOutDate: string;
  active: boolean;
  notes?: string;
  fatherName?: string | null; // for the Hotel Eye register (migration 0015)
  homeAddress?: string | null;
  createdAt: string;
}

// Matches activity_log.action (see supabase/migrations/0006 and src/domain/activity.ts).
export type ActivityType = string;

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  subtitle: string;
  amount?: number;
  date: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  sign: '+' | '-' | null; // money in / out / no money shown as +/-
}
