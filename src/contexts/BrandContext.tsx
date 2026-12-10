import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { applyBrandToDocument } from '../lib/brandDocument';
import { cacheBrand, cachedBrand, currentSlug, rememberSlug, DEFAULT_BRAND, getOwnBranding, getPublicBranding, type Brand } from '../lib/branding';

// The hostel's own look, everywhere: name, logo, colour, "Powered by".
// Before login it comes from the web address; after login from the
// owner's organization. The last one is remembered for a fast start.

interface BrandValue {
  brand: Brand;
  isBranded: boolean; // false = plain Hostelry
  reload: () => void;
}

const BrandContext = createContext<BrandValue>({ brand: DEFAULT_BRAND, isBranded: false, reload: () => undefined });

export function BrandProvider({ children }: { children: ReactNode }) {
  const { session, hostel } = useAuth();
  const [brand, setBrand] = useState<Brand>(() => cachedBrand() ?? DEFAULT_BRAND);
  const [tick, setTick] = useState(0);
  useLocation(); // re-read the address after /h/<slug> links
  const slug = currentSlug();

  useEffect(() => {
    let alive = true;
    const orgId = hostel?.organizationId;
    (async () => {
      let next: Brand | null = null;
      try {
        if (session && orgId) next = await getOwnBranding(orgId);
        else if (!session && slug) next = await getPublicBranding(slug);
        else if (!session) next = DEFAULT_BRAND;
      } catch {
        return; // weak signal: keep what is on screen
      }
      if (!alive || !next) return;
      setBrand(next);
      if (session && next.slug) rememberSlug(next.slug); // login page stays theirs after logout
      cacheBrand(next.slug || next.logoUrl || next.color ? next : null);
    })();
    return () => { alive = false; };
  }, [session, hostel?.organizationId, slug, tick]);

  useEffect(() => applyBrandToDocument(brand), [brand]);

  const isBranded = !!(brand.slug || brand.logoUrl || brand.color || brand.name !== DEFAULT_BRAND.name);
  return <BrandContext.Provider value={{ brand, isBranded, reload: () => setTick((n) => n + 1) }}>{children}</BrandContext.Provider>;
}

export const useBrand = () => useContext(BrandContext);
