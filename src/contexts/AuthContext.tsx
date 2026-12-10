import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Hostel } from '../types';
import { isOnboardingDone } from '../lib/db';

interface AuthContextValue {
  session: Session | null;
  hostel: Hostel | null;
  onboarded: boolean | null; // null = not yet known
  loading: boolean;
  refreshHostel: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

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

  const loadHostel = async (userId: string) => {
    const { data } = await supabase.from('hostels').select('*').eq('id', userId).maybeSingle();
    if (data) {
      setHostel({
        id: data.id,
        name: data.name,
        ownerName: data.owner_name,
        phone: data.phone,
        status: data.status,
        createdAt: data.created_at,
      });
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
      const { data } = await supabase.auth.getSession();

      if (data.session && isStale()) {
        await supabase.auth.signOut();
        setSession(null);
        setLoading(false);
        return;
      }

      if (data.session) stampOpenedNow();
      setSession(data.session);
      if (data.session?.user?.id) await loadHostel(data.session.user.id);
      setLoading(false);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession?.user?.id) {
        stampOpenedNow();
        await loadHostel(newSession.user.id);
      } else {
        setHostel(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshHostel = async () => {
    if (session) await loadHostel(session.user.id);
  };

  const signOut = async () => {
    localStorage.removeItem(LAST_OPENED_KEY);
    await supabase.auth.signOut();
  };

  // Uses the same email_exists RPC as the mobile app so "forgot
  // password" can show a real "no account found" message instead of
  // Supabase's default always-say-success response.
  const resetPassword = async (email: string): Promise<{ error: string | null }> => {
    const trimmed = email.trim();
    const { data: exists, error: checkError } = await supabase.rpc('email_exists', { check_email: trimmed });
    if (checkError) {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
      return { error: error ? friendlyAuthError(error.message) : null };
    }
    if (!exists) return { error: 'No account found with this email.' };
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
    return { error: error ? friendlyAuthError(error.message) : null };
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
  if (m.includes('invalid login credentials')) return 'Wrong email or password. Please try again.';
  if (m.includes('email not confirmed')) return 'This account is not confirmed yet. Contact support.';
  if (m.includes('network')) return 'No internet connection. Please check your network and try again.';
  if (m.includes('security purposes') || m.includes('rate limit') || m.includes('too many'))
    return 'Too many attempts. Please wait a bit and try again.';
  return 'Something went wrong. Please try again.';
};
