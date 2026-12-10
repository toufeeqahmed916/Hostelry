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

// Sends a reset link. Supabase answers the same way whether or not the email
// has an account, so nobody can use this form to find out who our clients are.
// Returns null on success, or a raw error message (network, rate limit...).
export const sendPasswordReset = async (email: string): Promise<string | null> => {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error?.message ?? null;
};

// The person's chosen language, saved on their login so it follows them to
// any phone or computer.
export const saveLanguagePreference = async (language: 'en' | 'ur') => {
  const { error } = await supabase.auth.updateUser({ data: { language } });
  if (error) throw new Error(error.message);
};

// First login after approval: the owner replaces the temporary password.
export const changePassword = async (password: string) => {
  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) throw new Error(error.message);
};

// Setup wizard finished (or skipped).
export const finishSetup = async () => {
  const { error } = await supabase.auth.updateUser({ data: { setup_pending: false } });
  if (error) throw new Error(error.message);
};
