import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

// All Supabase auth calls live here so pages and contexts never touch the client directly.

export const getSession = async (): Promise<Session | null> => (await supabase.auth.getSession()).data.session;

export const onAuthChange = (cb: (event: AuthChangeEvent, session: Session | null) => void) => {
  const { data } = supabase.auth.onAuthStateChange(cb);
  return () => data.subscription.unsubscribe();
};

export const signInWithPassword = async (email: string, password: string): Promise<string | null> => {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error?.message ?? null;
};

export const signOut = async () => {
  await supabase.auth.signOut();
};

// Uses the same email_exists RPC as the Expo app (removal is planned in Phase 2).
// Returns null on success, or a raw error message / 'not_found'.
export const sendPasswordReset = async (email: string): Promise<string | null> => {
  const trimmed = email.trim();
  const { data: exists, error: checkError } = await supabase.rpc('email_exists', { check_email: trimmed });
  if (!checkError && !exists) return 'not_found';
  const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
  return error?.message ?? null;
};
