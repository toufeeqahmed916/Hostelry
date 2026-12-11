import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session } from '@supabase/supabase-js';
import * as auth from '../lib/auth';
import { getHostelForUser } from '../lib/settings';
import i18n, { currentLanguage, isLang, savedLanguage, setLanguage } from '../i18n';
import { Hostel } from '../types';
import { isOnboardingDone } from '../lib/settings';
import { clearOfflineData } from '../lib/queryClient';
import { getMyHostels } from '../lib/hostels';
import { isPlatformAdmin } from '../lib/admin';

const CURRENT_KEY = 'hostelry_current_hostel';

export interface AuthContextValue {
  session: Session | null;
  // The hostel being worked on now (switcher). All pages use this one.
  hostel: Hostel | null;
  // The owner's own account (login id = hostel id): status and setup gates.
  account: Hostel | null;
  // Every hostel this login can open (1 for most owners).
  hostels: Hostel[];
  switchHostel: (id: string) => void;
  onboarded: boolean | null; // null = not yet known
  // Hostelry staff allowed into /admin
  isAdmin: boolean;
  loading: boolean;
  refreshHostel: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

// Language on login: the owner's choice saved on their account wins, so it
// follows them to a new phone; otherwise keep what this device already uses.
const applyPreferredLanguage = async (session: Session) => {
  const own = session.user.user_metadata?.language;
  if (isLang(own) && own !== currentLanguage()) await setLanguage(own);
};

// Exported only so the dev preview (preview-ui.html) can pass a sample owner.
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Matches the mobile app: if the browser hasn't been opened in over
// 15 days, sign out automatically rather than leaving a stale session
// open indefinitely on a shared or forgotten device.
const INACTIVITY_LIMIT_DAYS = 15;
const LAST_OPENED_KEY = 'hostelry_last_opened_at';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [account, setHostel] = useState<Hostel | null>(null);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(() => {
    try { return localStorage.getItem(CURRENT_KEY); } catch { return null; }
  });
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadHostel = async (current: Session) => {
    const [data, admin] = await Promise.all([getHostelForUser(current.user.id), isPlatformAdmin().catch(() => false)]);
    setIsAdmin(admin);
    applyPreferredLanguage(current).catch(() => undefined);
    if (data) {
      setHostel(data);
      const list = data.status === 'active' ? await getMyHostels().catch(() => []) : [];
      setHostels(list.length ? list : [{ ...data, isPrimary: true }]);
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
        setIsAdmin(false);
      }
    });

    return unsubscribe;
  }, []);

  // The chosen hostel, if it is still one of ours and active; else the own account.
  const chosen = hostels.find((h) => h.id === currentId && h.status === 'active');
  const hostel: Hostel | null = account && chosen && chosen.id !== account.id ? { ...account, ...chosen, ownerName: account.ownerName, phone: account.phone } : account;

  const switchHostel = (id: string) => {
    setCurrentId(id);
    try { localStorage.setItem(CURRENT_KEY, id); } catch { /* ignore */ }
  };

  const refreshHostel = async () => {
    if (session) await loadHostel(session);
  };

  const signOut = async () => {
    localStorage.removeItem(LAST_OPENED_KEY);
    localStorage.removeItem(CURRENT_KEY);
    setCurrentId(null);
    setHostels([]);
    await auth.signOut();
    clearOfflineData();
  };

  const resetPassword = async (email: string): Promise<{ error: string | null }> => {
    const err = await auth.sendPasswordReset(email);
    return { error: err ? friendlyAuthError(err) : null };
  };

  return (
    <AuthContext.Provider value={{ session, hostel, account, hostels, switchHostel, onboarded, isAdmin, loading, refreshHostel, signOut, resetPassword }}>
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
