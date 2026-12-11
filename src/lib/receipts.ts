import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError, todayISO } from './errors';
import { getOwner } from './settings';
import type { PayMode, Student } from '../types';

// Numbered receipts (migration 0010). Numbers come from the database
// function issue_receipt() so they never repeat or skip, per organization:
// ALH-2026-0001, ALH-2026-0002, ...

export type ReceiptKind = 'rent' | 'advance' | 'deposit' | 'settlement';
export type ReceiptLang = 'en' | 'ur';

export interface ReceiptLine {
  type: 'rent' | 'deposit' | 'unpaidRent' | 'electricity' | 'damages' | 'other' | 'fromDeposit' | 'refund' | 'stillDue';
  amount: number;
  month?: number;
  year?: number;
  note?: string;
}

// Frozen copy of names and details, so an old receipt never changes later.
export interface ReceiptSnapshot {
  hostelName: string;
  hostelPhone?: string | null;
  hostelAddress?: string | null;
  logoUrl?: string | null;
  brandColor?: string | null;
  showPoweredBy?: boolean;
  tenantName: string;
  tenantPhone?: string | null;
  roomName?: string | null;
  bed?: string | null;
  lines: ReceiptLine[];
}

export interface Receipt {
  id?: string;
  studentId?: string | null;
  number: string;
  token?: string;
  kind: ReceiptKind;
  month?: number | null;
  year?: number | null;
  amount: number;
  balance: number;
  payMode?: string | null;
  tid?: string | null;
  paidDate: string;
  language: ReceiptLang;
  snapshot: ReceiptSnapshot;
  createdAt?: string;
}

const map = (r: any): Receipt => ({
  id: r.id,
  studentId: r.student_id ?? null,
  number: r.number,
  token: r.token,
  kind: r.kind,
  month: r.month,
  year: r.year,
  amount: r.amount,
  balance: r.balance,
  payMode: r.pay_mode ?? r.payMode ?? null,
  tid: r.tid ?? null,
  paidDate: r.paid_date ?? r.paidDate,
  language: r.language === 'ur' ? 'ur' : 'en',
  snapshot: { hostelName: '', tenantName: '', lines: [], ...(r.snapshot ?? {}) },
  createdAt: r.created_at,
});

export const receiptLink = (token: string) => `${window.location.origin}/r/${token}`;

// The tenant's reminder language decides the receipt language ("roman" prints in English).
export const receiptLanguageFor = (student: Pick<Student, 'reminderLanguage'>, appLang: string): ReceiptLang =>
  student.reminderLanguage === 'ur' ? 'ur' : student.reminderLanguage ? 'en' : appLang === 'ur' ? 'ur' : 'en';

// ---------- branding (cached for the session) ----------
export interface Brand {
  hostelName: string;
  hostelPhone: string | null;
  hostelAddress: string | null;
  logoUrl: string | null;
  brandColor: string | null;
  showPoweredBy: boolean;
}
const brandCache = new Map<string, Promise<Brand>>();
// After the owner changes the hostel name, logo or colour.
export const forgetBrand = () => brandCache.clear();

const loadBrand = async (hostelId: string, organizationId?: string | null): Promise<Brand> => {
  const owner = await getOwner(hostelId).catch(() => null);
  const brand: Brand = {
    hostelName: owner?.hostelName || 'Hostel',
    hostelPhone: owner?.phone || null,
    hostelAddress: null,
    logoUrl: null,
    brandColor: null,
    showPoweredBy: true,
  };
  if (organizationId) {
    const { data } = await supabase
      .from('organizations')
      .select('name, display_name, logo_url, primary_color, contact_phone, address, show_powered_by')
      .eq('id', organizationId)
      .maybeSingle();
    if (data) {
      // A display name still equal to the first name the account got (often "My Hostel")
      // was never chosen on purpose: the name in the owner's profile wins then.
      const custom = data.display_name && data.display_name !== data.name ? data.display_name : null;
      brand.hostelName = custom || owner?.hostelName || data.display_name || brand.hostelName;
      brand.hostelPhone = data.contact_phone || brand.hostelPhone;
      brand.hostelAddress = data.address || null;
      brand.logoUrl = data.logo_url || null;
      brand.brandColor = data.primary_color || null;
      brand.showPoweredBy = data.show_powered_by !== false;
    }
  }
  return brand;
};

export const getBrand = (hostelId: string, organizationId?: string | null) => {
  const key = `${hostelId}:${organizationId ?? ''}`;
  if (!brandCache.has(key)) {
    brandCache.set(
      key,
      loadBrand(hostelId, organizationId).catch((e) => {
        brandCache.delete(key);
        throw e;
      })
    );
  }
  return brandCache.get(key)!;
};

// ---------- issue / read ----------
export interface IssueInput {
  hostelId: string;
  organizationId?: string | null;
  student: Pick<Student, 'id' | 'name' | 'phone' | 'roomName' | 'bed'>;
  paymentId?: string | null;
  kind: ReceiptKind;
  lines: ReceiptLine[];
  amount: number; // money received now (or given back, for a settlement)
  balance: number; // still owed after this
  month?: number | null;
  year?: number | null;
  payMode?: PayMode | null;
  tid?: string | null;
  language: ReceiptLang;
  paidDate?: string;
}

// Returns null (no error) before migration 0010 is run, so saving a payment
// never fails just because receipts are not switched on yet.
export const issueReceipt = async (i: IssueInput): Promise<Receipt | null> => {
  const brand = await getBrand(i.hostelId, i.organizationId);
  const snapshot: ReceiptSnapshot = {
    ...brand,
    tenantName: i.student.name,
    tenantPhone: i.student.phone ?? null,
    roomName: i.student.roomName ?? null,
    bed: i.student.bed ?? null,
    lines: i.lines,
  };
  const { data, error } = await supabase.rpc('issue_receipt', {
    p_hostel_id: i.hostelId,
    p_student_id: i.student.id,
    p_payment_id: i.paymentId ?? null,
    p_kind: i.kind,
    p_amount: Math.round(i.amount),
    p_balance: Math.round(i.balance),
    p_month: i.month ?? null,
    p_year: i.year ?? null,
    p_pay_mode: i.payMode ?? null,
    p_tid: i.tid ?? null,
    p_paid_date: i.paidDate ?? todayISO(),
    p_language: i.language,
    p_snapshot: snapshot,
  });
  if (error && isMissingInDatabase(error)) return null;
  throwIfError(error);
  return map(Array.isArray(data) ? data[0] : data);
};

export const getStudentReceipts = async (studentId: string): Promise<Receipt[]> => {
  const { data, error } = await supabase.from('receipts').select('*').eq('student_id', studentId).order('created_at', { ascending: false });
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return (data ?? []).map(map);
};

// Public page /r/:token (no login). Null when the link is wrong.
export const getPublicReceipt = async (token: string): Promise<Receipt | null> => {
  const { data, error } = await supabase.rpc('get_public_receipt', { p_token: token });
  if (error && isMissingInDatabase(error)) return null;
  throwIfError(error);
  return data ? { ...map(data), token } : null;
};
