import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';
import type { Hostel } from '../types';

// ---------- Hostel row (account record used for activation) ----------
export const getHostelForUser = async (userId: string): Promise<Hostel | null> => {
  const { data, error } = await supabase.from('hostels').select('*').eq('id', userId).maybeSingle();
  throwIfError(error);
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    ownerName: data.owner_name,
    phone: data.phone,
    status: data.status,
    createdAt: data.created_at,
    organizationId: data.organization_id ?? null,
  };
};

export const updateHostel = async (hostelId: string, fields: { name?: string; ownerName?: string; phone?: string }) => {
  const payload: Record<string, unknown> = {};
  if (fields.name !== undefined) payload.name = fields.name;
  if (fields.ownerName !== undefined) payload.owner_name = fields.ownerName;
  if (fields.phone !== undefined) payload.phone = fields.phone;
  const { error } = await supabase.from('hostels').update(payload).eq('id', hostelId);
  throwIfError(error);
};

// ---------- App settings (key/value store shared with the Expo app) ----------
// Editing the profile here also shows in the phone app, and vice versa.
export const saveSetting = async (hostelId: string, key: string, value: string) => {
  const { error } = await supabase.from('app_settings').upsert({ hostel_id: hostelId, key, value }, { onConflict: 'hostel_id,key' });
  throwIfError(error);
};

export const getSetting = async (hostelId: string, key: string): Promise<string | null> => {
  const { data, error } = await supabase.from('app_settings').select('value').eq('hostel_id', hostelId).eq('key', key).maybeSingle();
  throwIfError(error);
  return data?.value ?? null;
};

export const saveOwner = async (hostelId: string, owner: { name: string; hostelName: string; phone: string }) => {
  await saveSetting(hostelId, 'ownerName', owner.name);
  await saveSetting(hostelId, 'hostelName', owner.hostelName);
  await saveSetting(hostelId, 'ownerPhone', owner.phone);
  await saveSetting(hostelId, 'onboardingDone', 'true');
};

export const getOwner = async (hostelId: string): Promise<{ name: string; hostelName: string; phone: string } | null> => {
  const done = await getSetting(hostelId, 'onboardingDone');
  if (!done) return null;
  return {
    name: (await getSetting(hostelId, 'ownerName')) ?? '',
    hostelName: (await getSetting(hostelId, 'hostelName')) ?? '',
    phone: (await getSetting(hostelId, 'ownerPhone')) ?? '',
  };
};

export const isOnboardingDone = async (hostelId: string): Promise<boolean> =>
  (await getSetting(hostelId, 'onboardingDone')) === 'true';

// ---------- Organization defaults (migration 0008) ----------
// The language new staff see until they pick their own. 'en' if the
// organization or the column doesn't exist yet.
export const getOrganizationLanguage = async (organizationId: string | null | undefined): Promise<'en' | 'ur'> => {
  if (!organizationId) return 'en';
  const { data, error } = await supabase.from('organizations').select('default_language').eq('id', organizationId).maybeSingle();
  if (error) {
    if (isMissingInDatabase(error)) return 'en';
    throw new Error(error.message);
  }
  return data?.default_language === 'ur' ? 'ur' : 'en';
};

export const setOrganizationLanguage = async (organizationId: string, language: 'en' | 'ur') => {
  const { error } = await supabase.from('organizations').update({ default_language: language }).eq('id', organizationId);
  throwIfError(error);
};
