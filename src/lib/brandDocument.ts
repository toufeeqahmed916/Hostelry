import { applyBrandColor } from './theme';
import type { Brand } from './branding';

// Puts the brand on the page itself: tab title, favicon, home-screen icon
// and name (iPhone), theme colour and the install details (manifest).

const setLink = (rel: string, href: string, extra: Record<string, string> = {}) => {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
  if (el.href !== href) el.href = href;
};

const setMeta = (name: string, content: string) => {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
};

export const manifestUrl = (slug: string | null): string => {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!slug || !base || !key) return '/manifest.webmanifest';
  const q = new URLSearchParams({ p_slug: slug, p_origin: window.location.origin, apikey: key });
  return `${base}/rest/v1/rpc/get_app_manifest?${q.toString()}`;
};

let baseTitle = 'Hostelry';
let lastPage: string | undefined;
// Tab title "Tenants | Al-Hamd Hostel". Remembers the page so a brand change keeps it.
export const pageTitle = (page: string | undefined = lastPage) => {
  lastPage = page;
  document.title = page ? `${page} | ${baseTitle}` : baseTitle;
};

export function applyBrandToDocument(brand: Brand) {
  applyBrandColor(brand.color);
  baseTitle = brand.name || 'Hostelry';
  pageTitle();
  const icon = brand.logoUrl ?? '/favicon.svg';
  setLink('icon', icon, { type: brand.logoUrl ? 'image/png' : 'image/svg+xml' });
  setLink('apple-touch-icon', brand.logoUrl ?? '/apple-touch-icon.png');
  setMeta('apple-mobile-web-app-title', baseTitle.slice(0, 20));
  setMeta('application-name', baseTitle);
  setMeta('apple-mobile-web-app-capable', 'yes');
  setMeta('mobile-web-app-capable', 'yes');
  // The manifest comes from Supabase for a branded hostel (cross-origin is fine for manifests).
  setLink('manifest', manifestUrl(brand.slug), { crossorigin: 'anonymous' });
}
