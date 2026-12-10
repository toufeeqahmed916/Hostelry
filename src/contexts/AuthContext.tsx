import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session } from '@supabase/supabase-js';
import * as auth from '../lib/auth';
import { getHostelForUser, getOrganizationLanguage } from '../lib/settings';
import i18n, { currentLanguage, isLang, savedLanguage, setLanguage } from '../i18n';
import { Hostel } from '../types';
import { isOnboardingDone } from '../lib/settings';

interface AuthContextValue {
  session: Session | null;
  hostel: Hostel | null;
  onboarded: boolean | null; // null = not yet known
  loading: boolean;
  refreshHostel: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

// Language on login: the person's own choice (saved on their account) wins,
// then a choice already made on this phone, then the organization default.
const applyPreferredLanguage = async (session: Session, organizationId?: string | null) => {
  const own = session.user.user_metadata?.language;
  if (isLang(own)) {
    if (own !== currentLanguage()) await setLanguage(own);
    return;
  }
  if (savedLanguage()) return;
  const orgLang = await getOrganizationLanguage(organizationId).catch(() => 'en' as const);
  if (orgLang !== currentLanguage()) await setLanguage(orgLang);
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Matches the mobile app: if the browser hasn't been opened in over
// 15 days, sign out automatically rather than leaving a stale session
// open indefinitely on a shared or forgotten device.
const INACTIVITY_LIMIT_DAYS = 15;
const LAST_OPENED_KEY = 'hostelry_last_opened_at';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHostel = async (current: Session) => {
    const data = await getHostelForUser(current.user.id);
    applyPreferredLanguage(current, data?.organizationId).catch(() => undefined);
    if (data) {
      setHostel(data);
      if (data.status === 'active') {
        setOnboarded(await isOnboardingDone(data.id));
      } else {
        setOnboarded(null);
      }
    } else {
      setHostel(null);
      setOnboarded(null);
    }
  };

  const isStale = (): boolean => {
    const lastOpened = localStorage.getItem(LAST_OPENED_KEY);
    if (!lastOpened) return false;
    const daysSince = (Date.now() - new Date(lastOpened).getTime()) / (1000 * 60 * 60 * 24);
    return daysSince > INACTIVITY_LIMIT_DAYS;
  };
  const stampOpenedNow = () => localStorage.setItem(LAST_OPENED_KEY, new Date().toISOString());

  useEffect(() => {
    (async () => {
      const current = await auth.getSession();

      if (current && isStale()) {
        await auth.signOut();
        setSession(null);
        setLoading(false);
        return;
      }

      if (current) stampOpenedNow();
      setSession(current);
      if (current?.user?.id) await loadHostel(current);
      setLoading(false);
    })();

    const unsubscribe = auth.onAuthChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession?.user?.id) {
        stampOpenedNow();
        await loadHostel(newSession);
      } else {
        setHostel(null);
      }
    });

    return unsubscribe;
  }, []);

  const refreshHostel = async () => {
    if (session) await loadHostel(session);
  };

  const signOut = async () => {
    localStorage.removeItem(LAST_OPENED_KEY);
    await auth.signOut();
  };

  const resetPassword = async (email: string): Promise<{ error: string | null }> => {
    const err = await auth.sendPasswordReset(email);
    return { error: err ? friendlyAuthError(err) : null };
  };

  return (
    <AuthContext.Provider value={{ session, hostel, onboarded, loading, refreshHostel, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const friendlyAuthError = (message: string): string => {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return i18n.t('auth.errors.wrongPassword');
  if (m.includes('email not confirmed')) return i18n.t('auth.errors.notConfirmed');
  if (m.includes('network') || m.includes('failed to fetch')) return i18n.t('errors.offline');
  if (m.includes('security purposes') || m.includes('rate limit') || m.includes('too many')) return i18n.t('auth.errors.tooMany');
  return i18n.t('errors.generic');
};
