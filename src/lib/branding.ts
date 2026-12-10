import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';

// "Their own app": which hostel's name, logo and colour to show.
//
// Where the hostel comes from, in order:
//   1. a subdomain of VITE_ROOT_DOMAIN   alhamd.hostelry.pk  -> alhamd
//   2. a link path                       /h/alhamd           -> alhamd
//   3. the last one used on this phone (so the installed app keeps it)
// After login the owner's own organization always wins.

export interface Brand {
  slug: string | null;
  name: string;
  logoUrl: string | null;
  color: string | null;
  showPoweredBy: boolean;
}

export const DEFAULT_BRAND: Brand = { slug: null, name: 'Hostelry', logoUrl: null, color: null, showPoweredBy: true };

const SLUG_KEY = 'hostelry_brand_slug';
const CACHE_KEY = 'hostelry_brand';
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const NOT_A_HOSTEL = new Set(['www', 'app', 'api', 'admin', 'staging', 'dev', 'test']);

export const isSlug = (s: string | null | undefined): s is string => !!s && SLUG_RE.test(s) && !NOT_A_HOSTEL.has(s);

// Pure, for tests: the slug in a web address, or null.
export function slugFromLocation(hostname: string, pathname: string, rootDomain?: string): string | null {
  const host = hostname.toLowerCase();
  const root = rootDomain?.toLowerCase().replace(/^\.+/, '');
  if (root && host.endsWith(`.${root}`)) {
    const label = host.slice(0, -(root.length + 1));
    if (!label.includes('.') && isSlug(label)) return label;
  }
  const m = /^\/h\/([^/?#]+)/i.exec(pathname);
  const fromPath = m ? decodeURIComponent(m[1]).toLowerCase() : null;
  return isSlug(fromPath) ? fromPath : null;
}

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch { /* private mode */ }
};

export const currentSlug = (): string | null => {
  const fromUrl = slugFromLocation(window.location.hostname, window.location.pathname, import.meta.env.VITE_ROOT_DOMAIN);
  if (fromUrl) {
    write(SLUG_KEY, fromUrl);
    return fromUrl;
  }
  const saved = read(SLUG_KEY);
  return isSlug(saved) ? saved : null;
};

export const forgetSlug = () => write(SLUG_KEY, null);
export const rememberSlug = (slug: string) => { if (isSlug(slug)) write(SLUG_KEY, slug); };

// Last brand shown, so the next start draws it straight away (weak signal).
export const cachedBrand = (): Brand | null => {
  try {
    const raw = read(CACHE_KEY);
    return raw ? { ...DEFAULT_BRAND, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
};
export const cacheBrand = (b: Brand | null) => write(CACHE_KEY, b ? JSON.stringify(b) : null);

const toBrand = (r: any): Brand => ({
  slug: r?.slug ?? null,
  name: r?.name || DEFAULT_BRAND.name,
  logoUrl: r?.logoUrl ?? null,
  color: r?.color ?? null,
  showPoweredBy: r?.showPoweredBy !== false,
});

// Before login. Null when the link is unknown or 0011 is not run yet.
export const getPublicBranding = async (slug: string): Promise<Brand | null> => {
  const { data, error } = await supabase.rpc('get_public_branding', { p_slug: slug });
  if (error && isMissingInDatabase(error)) return null;
  throwIfError(error);
  return data ? toBrand(data) : null;
};

// After login: the owner's own organization.
export const getOwnBranding = async (organizationId: string): Promise<Brand | null> => {
  const { data, error } = await supabase
    .from('organizations')
    .select('slug, name, display_name, logo_url, primary_color, show_powered_by')
    .eq('id', organizationId)
    .maybeSingle();
  if (error && isMissingInDatabase(error)) return null;
  throwIfError(error);
  if (!data) return null;
  return toBrand({ slug: data.slug, name: data.display_name || data.name, logoUrl: data.logo_url, color: data.primary_color, showPoweredBy: data.show_powered_by });
};

// ---------- owner settings ----------
export interface BrandSettings {
  displayName: string;
  color: string | null;
  contactPhone: string | null;
  contactWhatsapp: string | null;
  address: string | null;
}

export const saveBranding = async (organizationId: string, s: BrandSettings) => {
  const { error } = await supabase
    .from('organizations')
    .update({
      display_name: s.displayName.trim() || null,
      primary_color: s.color,
      contact_phone: s.contactPhone,
      contact_whatsapp: s.contactWhatsapp,
      address: s.address?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', organizationId);
  throwIfError(error);
};

export const getBrandSettings = async (organizationId: string): Promise<BrandSettings & { slug: string | null; logoUrl: string | null }> => {
  const { data, error } = await supabase
    .from('organizations')
    .select('slug, name, display_name, logo_url, primary_color, contact_phone, contact_whatsapp, address')
    .eq('id', organizationId)
    .maybeSingle();
  throwIfError(error);
  return {
    slug: data?.slug ?? null,
    logoUrl: data?.logo_url ?? null,
    displayName: data?.display_name || data?.name || '',
    color: data?.primary_color ?? null,
    contactPhone: data?.contact_phone ?? null,
    contactWhatsapp: data?.contact_whatsapp ?? null,
    address: data?.address ?? null,
  };
};

// Logo goes in the public "logos" bucket as a 512 x 512 PNG (also the app icon).
export const uploadLogo = async (organizationId: string, file: File): Promise<string> => {
  const { squareLogo } = await import('../utils/image');
  const small = await squareLogo(file);
  const ext = 'png';
  const path = `${organizationId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('logos').upload(path, small, { contentType: small.type, upsert: false, cacheControl: '31536000' });
  throwIfError(error);
  const url = supabase.storage.from('logos').getPublicUrl(path).data.publicUrl;
  const res = await supabase.from('organizations').update({ logo_url: url, updated_at: new Date().toISOString() }).eq('id', organizationId);
  throwIfError(res.error);
  return url;
};

// Owner picks their app link once. Returns an error key or null.
export const claimAppLink = async (slug: string): Promise<'taken' | 'invalid' | 'already_set' | 'missing' | null> => {
  const { error } = await supabase.rpc('claim_app_link', { p_slug: slug });
  if (!error) return null;
  if (isMissingInDatabase(error)) return 'missing';
  const hint = (error as { hint?: string }).hint;
  if (hint === 'taken' || hint === 'invalid' || hint === 'already_set') return hint;
  throw new Error(error.message);
};

// Full link to give tenants / to open on the phone.
export const appLink = (slug: string): string => {
  const root = import.meta.env.VITE_ROOT_DOMAIN as string | undefined;
  return root ? `https://${slug}.${root}` : `${window.location.origin}/h/${slug}`;
};
