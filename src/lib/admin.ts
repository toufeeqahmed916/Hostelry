import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';
import type { PlatformSettings } from './access';
import type { Plan } from '../domain/access';

// /admin panel: platform admins only. The database checks this again on
// every call (is_platform_admin), so hiding the page is not the only guard.

export const isPlatformAdmin = async (): Promise<boolean> => {
  const { data, error } = await supabase.rpc('is_platform_admin');
  if (error) return false;
  return data === true;
};

export interface AccessRequest {
  id: string;
  kind: 'new' | 'renewal';
  status: 'pending' | 'approved' | 'rejected';
  ownerName: string;
  hostelNames: string[];
  city: string;
  whatsapp: string;
  email: string;
  beds: number | null;
  plan: string | null;
  months: number;
  amount: number | null;
  paymentMethod: string | null;
  transactionId: string | null;
  wantedSlug: string | null;
  brandColor: string | null;
  address: string | null;
  tenantContact: string | null;
  logoPath: string | null;
  proofPath: string | null;
  organizationId: string | null;
  rejectReason: string | null;
  createdAt: string;
}

const mapRequest = (r: any): AccessRequest => ({
  id: r.id,
  kind: r.kind,
  status: r.status,
  ownerName: r.owner_name,
  hostelNames: r.hostel_names ?? [],
  city: r.city,
  whatsapp: r.whatsapp,
  email: r.email,
  beds: r.beds,
  plan: r.plan,
  months: r.months ?? 1,
  amount: r.amount,
  paymentMethod: r.payment_method ?? null,
  transactionId: r.transaction_id,
  wantedSlug: r.wanted_slug ?? null,
  brandColor: r.brand_color,
  address: r.address,
  tenantContact: r.tenant_contact,
  logoPath: r.logo_path,
  proofPath: r.payment_proof_path,
  organizationId: r.organization_id,
  rejectReason: r.reject_reason,
  createdAt: r.created_at,
});

export const listRequests = async (status: AccessRequest['status']): Promise<AccessRequest[]> => {
  const { data, error } = await supabase
    .from('access_requests')
    .select('*')
    .eq('status', status)
    .order('created_at', { ascending: status === 'pending' })
    .limit(100);
  throwIfError(error);
  return (data ?? []).map(mapRequest);
};

// Payment screenshots are private: a link that works for 10 minutes.
export const proofLink = async (path: string): Promise<string> => {
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 600);
  throwIfError(error);
  return data!.signedUrl;
};

export const logoLink = (path: string): string => supabase.storage.from('logos').getPublicUrl(path).data.publicUrl;

export const rejectRequest = async (id: string, reason: string) => {
  const { data: who } = await supabase.auth.getUser();
  const { error } = await supabase
    .from('access_requests')
    .update({ status: 'rejected', reject_reason: reason.trim() || null, reviewed_by: who.user?.id ?? null, reviewed_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'pending');
  throwIfError(error);
};

export interface Approved {
  email: string;
  password: string;
  organizationId: string;
  slug: string | null;
  whatsapp: string;
  ownerName: string;
  hostelName: string;
}

// New client: the approve-access server function makes the login and workspace.
// Returns an error key the page can translate, or the login details.
export const approveRequest = async (id: string): Promise<Approved> => {
  const { data, error } = await supabase.functions.invoke('approve-access', { body: { requestId: id } });
  if (error) {
    let code = '';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      code = (await ctx.json().catch(() => ({})))?.error ?? '';
    }
    if ((error as { name?: string }).name === 'FunctionsFetchError' || /not found|404/i.test(error.message)) code = code || 'function_missing';
    throw new Error(code || error.message);
  }
  return data as Approved;
};

export const approveRenewal = async (id: string): Promise<string> => {
  const { data, error } = await supabase.rpc('admin_approve_renewal', { p_request: id });
  throwIfError(error);
  return data as string;
};

export interface OrgRow {
  id: string;
  name: string;
  displayName: string | null;
  slug: string | null;
  plan: string | null;
  planExpiresAt: string | null;
  status: 'pending' | 'active' | 'suspended' | 'read_only';
  createdAt: string;
  logoUrl: string | null;
  primaryColor: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  address: string | null;
  showPoweredBy: boolean;
  ownerEmail: string | null;
  ownerPhone: string | null;
  hostels: number;
  beds: number;
  tenants: number;
}

export const listOrganizations = async (): Promise<OrgRow[]> => {
  const { data, error } = await supabase.rpc('admin_organizations');
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return ((data ?? []) as any[]).map((o) => ({
    id: o.id,
    name: o.name,
    displayName: o.display_name,
    slug: o.slug,
    plan: o.plan,
    planExpiresAt: o.plan_expires_at,
    status: o.status,
    createdAt: o.created_at,
    logoUrl: o.logo_url,
    primaryColor: o.primary_color,
    contactPhone: o.contact_phone,
    contactWhatsapp: o.contact_whatsapp,
    address: o.address,
    showPoweredBy: o.show_powered_by !== false,
    ownerEmail: o.owner_email,
    ownerPhone: o.owner_phone,
    hostels: Number(o.hostels) || 0,
    beds: Number(o.beds) || 0,
    tenants: Number(o.tenants) || 0,
  }));
};

export const extendPlan = async (orgId: string, months: number, plan: string | null) => {
  const { error } = await supabase.rpc('admin_extend_plan', { p_org: orgId, p_months: months, p_plan: plan });
  throwIfError(error);
};

export const setOrgStatus = async (orgId: string, status: 'active' | 'suspended' | 'read_only') => {
  const { error } = await supabase.rpc('admin_set_status', { p_org: orgId, p_status: status });
  throwIfError(error);
};

// Returns an error key ('taken' | 'invalid') or null.
export const setOrgSlug = async (orgId: string, slug: string): Promise<'taken' | 'invalid' | null> => {
  const { error } = await supabase.rpc('admin_set_slug', { p_org: orgId, p_slug: slug });
  if (!error) return null;
  const hint = (error as { hint?: string }).hint;
  if (hint === 'taken' || hint === 'invalid') return hint;
  throw new Error(error.message);
};

export const updateOrgBranding = async (
  orgId: string,
  b: { displayName: string; color: string | null; contactWhatsapp: string | null; address: string | null; showPoweredBy: boolean },
) => {
  const { error } = await supabase.rpc('admin_update_branding', {
    p_org: orgId,
    p_display_name: b.displayName,
    p_color: b.color,
    p_whatsapp: b.contactWhatsapp,
    p_address: b.address,
    p_show_powered_by: b.showPoweredBy,
  });
  throwIfError(error);
};

// Pay once, use forever: lifetime plan, no end date.
export const makeLifetime = async (orgId: string) => {
  const { error } = await supabase.rpc('admin_make_lifetime', { p_org: orgId });
  throwIfError(error);
};

export const seedDemo = async (hostelId: string): Promise<number> => {
  const { data, error } = await supabase.rpc('seed_demo_data', { p_hostel: hostelId });
  if (error && (error as { hint?: string }).hint === 'not_empty') throw new Error('not_empty');
  throwIfError(error);
  return data as number;
};

export const savePlatformSettings = async (s: PlatformSettings) => {
  const blank = (v?: string | null) => (v?.trim() ? v.trim() : null);
  const { error } = await supabase
    .from('platform_settings')
    .update({
      jazzcash_number: blank(s.jazzcashNumber),
      jazzcash_name: blank(s.jazzcashName),
      easypaisa_number: blank(s.easypaisaNumber),
      easypaisa_name: blank(s.easypaisaName),
      bank_name: blank(s.bankName),
      iban: blank(s.iban),
      account_title: blank(s.accountTitle),
      raast_id: blank(s.raastId),
      sales_whatsapp: blank(s.salesWhatsapp),
      app_url: blank(s.appUrl)?.replace(/\/+$/, '') ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  throwIfError(error);
};

export const savePlan = async (p: Plan) => {
  const { error } = await supabase
    .from('plans')
    .update({ name: p.name.trim(), price: p.price, max_beds: p.maxBeds, max_hostels: p.maxHostels })
    .eq('id', p.id);
  throwIfError(error);
};

// ---------- Add a client yourself ----------
// For owners who talk on WhatsApp and pay you directly. Saves it as a request
// (so it shows in your records), then approves it straight away with the same
// approve-access function: login, workspace, plan, WhatsApp message.
export interface ManualClient {
  ownerName: string;
  hostelName: string;
  city: string;
  whatsapp: string; // 923XXXXXXXXX
  email: string;
  plan: string;
  amount: number;
  paidVia: 'cash' | 'jazzcash' | 'easypaisa' | 'bank' | 'raast';
  reference: string; // transaction id or a note
  proof: File | null;
}

export const addClientYourself = async (c: ManualClient): Promise<Approved> => {
  let proofPath: string | null = null;
  if (c.proof) {
    const { compressImage } = await import('../utils/image');
    const isPdf = c.proof.type === 'application/pdf';
    const file = isPdf ? c.proof : await compressImage(c.proof);
    proofPath = `access-requests/${crypto.randomUUID()}/payment.${isPdf ? 'pdf' : 'jpg'}`;
    const up = await supabase.storage.from('payment-proofs').upload(proofPath, file, { contentType: file.type, upsert: false });
    throwIfError(up.error);
  }
  const id = crypto.randomUUID();
  const ref = c.reference.trim();
  const { error } = await supabase.from('access_requests').insert({
    id,
    owner_name: c.ownerName.trim(),
    hostel_names: [c.hostelName.trim().replace(/\s+/g, ' ')],
    city: c.city.trim(),
    whatsapp: c.whatsapp,
    email: c.email.trim().toLowerCase(),
    plan: c.plan,
    months: 1,
    amount: c.amount,
    // "Cash" is not a payment-method value in the table; it is kept in the reference.
    payment_method: c.paidVia === 'cash' ? null : c.paidVia,
    transaction_id: c.paidVia === 'cash' ? (ref ? `Cash: ${ref}` : 'Cash') : ref || null,
    payment_proof_path: proofPath,
    kind: 'new',
  });
  throwIfError(error);
  return approveRequest(id);
};
