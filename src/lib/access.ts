import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';
import type { PaymentAccounts } from '../domain/reminders';
import type { MyPlan, Plan } from '../domain/access';

// Get access form, renewals and the owner's plan (migration 0013).

export const getPlans = async (): Promise<Plan[]> => {
  const { data, error } = await supabase.from('plans').select('*').eq('active', true).order('sort');
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return (data ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    maxBeds: p.max_beds,
    maxHostels: p.max_hostels,
    customDomain: !!p.custom_domain,
    lifetime: !!p.lifetime,
  }));
};

export interface PlatformSettings extends PaymentAccounts {
  salesWhatsapp: string | null;
  appUrl: string | null;
}

// Fallback sales WhatsApp (923XXXXXXXXX) from Netlify / .env, used until it is set in /admin.
const ENV_SALES = (import.meta.env.VITE_SALES_WHATSAPP as string | undefined)?.replace(/\D/g, '') || null;

export const getPlatformSettings = async (): Promise<PlatformSettings> => {
  const { data, error } = await supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle();
  if (error && isMissingInDatabase(error)) return { salesWhatsapp: ENV_SALES, appUrl: null };
  throwIfError(error);
  return {
    jazzcashNumber: data?.jazzcash_number ?? null,
    jazzcashName: data?.jazzcash_name ?? null,
    easypaisaNumber: data?.easypaisa_number ?? null,
    easypaisaName: data?.easypaisa_name ?? null,
    bankName: data?.bank_name ?? null,
    iban: data?.iban ?? null,
    accountTitle: data?.account_title ?? null,
    raastId: data?.raast_id ?? null,
    salesWhatsapp: data?.sales_whatsapp ?? ENV_SALES,
    appUrl: data?.app_url ?? null,
  };
};

export type PayMethod = 'jazzcash' | 'easypaisa' | 'bank' | 'raast';

export interface AccessRequestInput {
  ownerName: string;
  hostelNames: string[];
  city: string;
  whatsapp: string; // 923XXXXXXXXX
  email: string;
  beds: number | null;
  plan: string;
  months: number;
  amount: number;
  paymentMethod: PayMethod;
  transactionId: string;
  wantedSlug: string | null;
  brandColor: string | null;
  address: string | null;
  tenantContact: string | null;
  logo: File | null;
  proof: File;
  // Renewal: the logged-in owner's organization
  renewalFor?: string | null;
}

// Files first (into access-requests/<random id>/...), then the request row.
// Visitors can upload there but never read anything back.
export const submitAccessRequest = async (f: AccessRequestInput): Promise<void> => {
  const folder = `access-requests/${crypto.randomUUID()}`;
  const { compressImage, squareLogo } = await import('../utils/image');

  let logoPath: string | null = null;
  if (f.logo) {
    const logo = await squareLogo(f.logo);
    logoPath = `${folder}/logo.png`;
    const up = await supabase.storage.from('logos').upload(logoPath, logo, { contentType: logo.type, upsert: false });
    throwIfError(up.error);
  }

  const isPdf = f.proof.type === 'application/pdf';
  const proof = isPdf ? f.proof : await compressImage(f.proof);
  const proofPath = `${folder}/payment.${isPdf ? 'pdf' : 'jpg'}`;
  const up = await supabase.storage.from('payment-proofs').upload(proofPath, proof, { contentType: proof.type, upsert: false });
  throwIfError(up.error);

  const { error } = await supabase.from('access_requests').insert({
    owner_name: f.ownerName.trim(),
    hostel_names: f.hostelNames,
    city: f.city.trim(),
    whatsapp: f.whatsapp,
    email: f.email.trim().toLowerCase(),
    beds: f.beds,
    plan: f.plan,
    months: f.months,
    amount: f.amount,
    payment_method: f.paymentMethod,
    transaction_id: f.transactionId.trim() || null,
    wanted_slug: f.wantedSlug,
    brand_color: f.brandColor,
    address: f.address?.trim() || null,
    tenant_contact: f.tenantContact?.trim() || null,
    logo_path: logoPath,
    payment_proof_path: proofPath,
    kind: f.renewalFor ? 'renewal' : 'new',
    organization_id: f.renewalFor ?? null,
  });
  throwIfError(error);
};

// The owner's plan and how long is left (banner, renew page).
export const getMyPlan = async (): Promise<MyPlan | null> => {
  const { data, error } = await supabase.rpc('my_plan');
  if (error && isMissingInDatabase(error)) return null;
  throwIfError(error);
  return (data as MyPlan | null) ?? null;
};
